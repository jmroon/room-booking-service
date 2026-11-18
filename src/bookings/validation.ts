import { ValidationError } from "../errors";

export const MAX_BOOKING_MINUTES = 8 * 60;

/** Throws a ValidationError unless the slot is a bookable time range. */
export function validateSlot(startsAt: Date, endsAt: Date, now: Date): void {
  if (endsAt <= startsAt) {
    throw new ValidationError("endsAt must be after startsAt");
  }
  if (startsAt < now) {
    throw new ValidationError("bookings cannot start in the past");
  }
  const minutes = (endsAt.getTime() - startsAt.getTime()) / 60_000;
  if (minutes > MAX_BOOKING_MINUTES) {
    throw new ValidationError(`bookings cannot be longer than ${MAX_BOOKING_MINUTES} minutes`);
  }
}
