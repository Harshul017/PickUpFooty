import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Kysely } from "kysely";
import type { DB } from "../../src/db/types.js";
import { startTestDatabase, type TestDatabase } from "../helpers/db.js";
import { createMatch, createUser, fillMatch, waitlistPlayer } from "../helpers/fixtures.js";

type MatchesModule = typeof import("../../src/modules/matches/service.js");

/**
 * The browse list is drawn straight from this payload, so it has to carry the
 * venue, the pitch and the queue length without a second request.
 */
describe("listing upcoming matches", () => {
  let testDb: TestDatabase;
  let db: Kysely<DB>;
  let listUpcomingMatches: MatchesModule["listUpcomingMatches"];

  beforeAll(async () => {
    testDb = await startTestDatabase();
    ({ db } = await import("../../src/lib/db.js"));
    ({ listUpcomingMatches } = await import("../../src/modules/matches/service.js"));
  });

  afterAll(async () => {
    await db?.destroy();
    await testDb?.stop();
  });

  it("carries the venue, pitch and times needed to draw a card", async () => {
    const host = await createUser(db);
    const match = await createMatch(db, { hostId: host.id, joinMode: "OPEN", capacity: 14 });

    const found = (await listUpcomingMatches({ limit: 50 })).find((m) => m.id === match.id);

    expect(found).toBeDefined();
    expect(found?.venue.name).toBe("Test venue");
    expect(found?.pitch.name).toBe("Pitch 1");
    expect(found?.capacity).toBe(14);
    expect(found?.joinMode).toBe("OPEN");
    // The range is unpacked into two instants rather than leaking tstzrange.
    expect(found?.startsAt.getTime()).toBe(match.startsAt.getTime());
    expect(found?.endsAt.getTime()).toBe(match.endsAt.getTime());
  });

  it("counts the waitlist as a number, not a bigint string", async () => {
    const host = await createUser(db);
    const match = await createMatch(db, { hostId: host.id, joinMode: "OPEN", capacity: 4 });
    await fillMatch(db, match.id, 0);

    for (let i = 0; i < 3; i += 1) {
      const waiter = await createUser(db);
      await waitlistPlayer(db, match.id, waiter.id);
    }

    const found = (await listUpcomingMatches({ limit: 50 })).find((m) => m.id === match.id);

    expect(found?.waitlistCount).toBe(3);
    expect(typeof found?.waitlistCount).toBe("number");
    // filled counts JOINED plus OFFERED, so a full match reads as full.
    expect(found?.filled).toBe(found?.capacity);
  });

  it("leaves format null when the match was created without one", async () => {
    const host = await createUser(db);
    const match = await createMatch(db, { hostId: host.id, joinMode: "OPEN" });

    const found = (await listUpcomingMatches({ limit: 50 })).find((m) => m.id === match.id);

    expect(found?.format).toBeNull();
  });
});
