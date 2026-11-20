import { pool, withTransaction } from "../db";
import { ConflictError, ForbiddenError, NotFoundError } from "../errors";
import * as repo from "./repository";
import type { Booking, NewBooking } from "./types";
import { validateSlot } from "./validation";

/**
 * Books a room for a time range.
 *
 * Throws ConflictError if the room already has a booking that overlaps the range.
 * `now` is a parameter so tests can fix the current time.
 */
export async function createBooking(input: NewBooking, now = new Date()): Promise<Booking> {
  validateSlot(input.startsAt, input.endsAt, now);

  return withTransaction(async (tx) => {
    // Hold the room row for the rest of the transaction so that bookings for the
    // same room are checked one at a time. Without this, two requests can both
    // pass the overlap check and both insert.
    const roomExists = await repo.lockRoom(tx, input.roomId);
    if (!roomExists) throw new NotFoundError("room not found");

    const conflicts = await repo.findOverlapping(tx, input.roomId, input.startsAt, input.endsAt);
    if (conflicts.length > 0) {
      throw new ConflictError("room is already booked for that time");
    }

    return repo.insert(tx, input);
  });
}

/** Cancels a booking and frees its slot. Only the user who made the booking can cancel it. */
export async function cancelBooking(bookingId: string, userId: string): Promise<Booking> {
  return withTransaction(async (tx) => {
    const booking = await repo.findByIdForUpdate(tx, bookingId);
    if (!booking) throw new NotFoundError("booking not found");
    if (booking.userId !== userId) {
      throw new ForbiddenError("only the person who made a booking can cancel it");
    }
    if (booking.status === "cancelled") return booking;

    return repo.markCancelled(tx, bookingId);
  });
}

/** Returns the room's bookings that fall inside the window, earliest first. */
export async function getRoomSchedule(roomId: string, from: Date, to: Date): Promise<Booking[]> {
  return repo.findOverlapping(pool, roomId, from, to);
}
