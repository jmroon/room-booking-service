import { pool } from "../db";
import { ValidationError } from "../errors";

/**
 * Returns the share of the window during which the room was booked, from 0 to 1.
 *
 * Bookings that straddle the edge of the window only count for the part inside it.
 * The facilities dashboard calls this once per room for the previous week.
 */
export async function roomUtilization(roomId: string, from: Date, to: Date): Promise<number> {
  const windowSeconds = (to.getTime() - from.getTime()) / 1000;
  if (windowSeconds <= 0) throw new ValidationError("to must be after from");

  const result = await pool.query<{ booked_seconds: string }>(
    `SELECT COALESCE(
              SUM(EXTRACT(EPOCH FROM (LEAST(ends_at, $3) - GREATEST(starts_at, $2)))),
              0
            ) AS booked_seconds
       FROM bookings
      WHERE room_id = $1
        AND status <> 'cancelled'
        AND starts_at < $3
        AND ends_at > $2`,
    [roomId, from, to],
  );

  return Number(result.rows[0]!.booked_seconds) / windowSeconds;
}
