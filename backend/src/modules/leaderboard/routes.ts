import { Router } from "express";
import { z } from "zod";
import { getStandings, topScorers } from "./service.js";

export const leaderboardRouter = Router();

const standingsQuery = z.object({
  week: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

leaderboardRouter.get("/leaderboard", async (req, res, next) => {
  try {
    const query = standingsQuery.parse(req.query);
    res.json(await getStandings({ weekStart: query.week, limit: query.limit }));
  } catch (err) {
    next(err);
  }
});

const scorersQuery = z.object({
  days: z.coerce.number().int().min(1).max(365).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

leaderboardRouter.get("/leaderboard/scorers", async (req, res, next) => {
  try {
    const query = scorersQuery.parse(req.query);
    res.json(await topScorers(query));
  } catch (err) {
    next(err);
  }
});
