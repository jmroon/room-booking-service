import { Router } from "express";
import { requireUser } from "../auth";
import {
  bookingParams,
  createBookingSchema,
  rescheduleBookingSchema,
  roomParams,
  windowQuery,
} from "./schemas";
import * as service from "./service";

export const bookingRoutes = Router();

bookingRoutes.post("/bookings", async (req, res) => {
  const userId = requireUser(req);
  const body = createBookingSchema.parse(req.body);
  const booking = await service.createBooking({ ...body, userId });
  res.status(201).json(booking);
});

bookingRoutes.patch("/bookings/:id", async (req, res) => {
  const userId = requireUser(req);
  const { id } = bookingParams.parse(req.params);
  const changes = rescheduleBookingSchema.parse(req.body);
  const booking = await service.rescheduleBooking({ bookingId: id, userId, ...changes });
  res.json(booking);
});

bookingRoutes.delete("/bookings/:id", async (req, res) => {
  const userId = requireUser(req);
  const { id } = bookingParams.parse(req.params);
  const booking = await service.cancelBooking(id, userId);
  res.json(booking);
});

bookingRoutes.get("/rooms/:roomId/bookings", async (req, res) => {
  requireUser(req);
  const { roomId } = roomParams.parse(req.params);
  const { from, to } = windowQuery.parse(req.query);
  res.json(await service.getRoomSchedule(roomId, from, to));
});
