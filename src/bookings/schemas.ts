import { z } from "zod";

/** An ISO 8601 timestamp with an explicit offset, parsed to a Date. */
const instant = z.iso.datetime({ offset: true }).transform((value) => new Date(value));

export const bookingParams = z.object({ id: z.uuid() });
export const roomParams = z.object({ roomId: z.uuid() });

export const createBookingSchema = z.object({
  roomId: z.uuid(),
  title: z.string().trim().min(1).max(200),
  startsAt: instant,
  endsAt: instant,
});

export const rescheduleBookingSchema = z.object({
  roomId: z.uuid().optional(),
  startsAt: instant.optional(),
  endsAt: instant.optional(),
});

export const windowQuery = z.object({ from: instant, to: instant });
