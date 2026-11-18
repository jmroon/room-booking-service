import { Router } from "express";
import { requireUser } from "../auth";
import { roomParams, windowQuery } from "../bookings/schemas";
import { roomUtilization } from "./utilization";

export const reportRoutes = Router();

reportRoutes.get("/rooms/:roomId/utilization", async (req, res) => {
  requireUser(req);
  const { roomId } = roomParams.parse(req.params);
  const { from, to } = windowQuery.parse(req.query);
  res.json({ roomId, from, to, utilization: await roomUtilization(roomId, from, to) });
});
