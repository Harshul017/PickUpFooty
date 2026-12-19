"use server";

import { revalidatePath } from "next/cache";
import { apiFetch, ApiError } from "@/lib/api";

export interface JoinResult {
  ok: boolean;
  message: string;
}

/**
 * Join, or take a place in the queue. The API decides which: 200 means a spot,
 * 202 means the waitlist. Either way the list is re-read afterwards so the
 * counts on screen match the database rather than an optimistic guess.
 */
export async function joinMatch(matchId: string): Promise<JoinResult> {
  try {
    const result = await apiFetch<{ status?: string; waitlistPosition?: number }>(
      `/matches/${matchId}/join`,
      { method: "POST" },
    );
    revalidatePath("/matches");

    if (result?.status === "WAITLISTED") {
      const place = result.waitlistPosition;
      return {
        ok: true,
        message: place
          ? `You are number ${place} on the waitlist.`
          : "You are on the waitlist.",
      };
    }
    return { ok: true, message: "You are in. See you there." };
  } catch (error) {
    if (error instanceof ApiError) {
      return { ok: false, message: error.message };
    }
    return { ok: false, message: "Could not reach the server. Try again." };
  }
}
