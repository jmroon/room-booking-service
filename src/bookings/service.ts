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

export interface RescheduleBookingInput {
  bookingId: string;
  userId: string;
  roomId?: string;
  startsAt?: Date;
  endsAt?: Date;
}

/**
 * Moves a booking to a new time, a new room, or both.
 *
 * The original booking is kept for history with status `rescheduled`. A new booking
 * is created in the new slot and points back to the original through `rescheduledFrom`.
 * Throws ConflictError if the new slot is already taken.
 */
export async function rescheduleBooking(
  input: RescheduleBookingInput,
  now = new Date(),
): Promise<Booking> {
  return withTransaction(async (tx) => {
    // Load the booking that is being rescheduled
    const existing = await repo.findById(tx, input.bookingId);
    if (!existing) throw new NotFoundError("booking not found");

    // Anything the caller did not send keeps its current value
    const roomId = input.roomId ?? existing.roomId;
    const startsAt = input.startsAt ?? existing.startsAt;
    const endsAt = input.endsAt ?? existing.endsAt;
    validateSlot(startsAt, endsAt, now);

    // Take the same room lock as createBooking so the overlap check is safe
    // under concurrent requests.
    await repo.lockRoom(tx, existing.roomId);

    // The booking must not conflict with itself, so exclude it from the check
    const conflicts = await repo.findOverlapping(tx, roomId, startsAt, endsAt, existing.id);
    if (conflicts.length > 0) {
      throw new ConflictError("Room is already booked for the requested time");
    }

    await repo.markRescheduled(tx, existing.id);
    const nb = await repo.insert(tx, {
      roomId,
      userId: input.userId,
      title: existing.title,
      startsAt,
      endsAt,
      rescheduledFrom: existing.id,
    });

    console.log("rescheduled booking", existing.id, "->", nb.id);
    return nb;
  });
}

/** Cancels a booking and frees its slot. Only the user who made the booking can cancel it. */
export async function cancelBooking(bookingId: string, userId: string): Promise<Booking> {
  const booking = await repo.findById(pool, bookingId);
  if (!booking) throw new NotFoundError("booking not found");
  if (booking.userId !== userId) {
    throw new ForbiddenError("only the person who made a booking can cancel it");
  }
  if (booking.status === "cancelled") return booking;

  return repo.markCancelled(pool, bookingId);
}

/** Returns the room's bookings that fall inside the window, earliest first. */
export async function getRoomSchedule(roomId: string, from: Date, to: Date): Promise<Booking[]> {
  return repo.findOverlapping(pool, roomId, from, to);
}
