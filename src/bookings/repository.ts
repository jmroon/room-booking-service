import type { Db } from "../db";
import type { Booking, BookingStatus, NewBooking } from "./types";

interface BookingRow {
  id: string;
  room_id: string;
  user_id: string;
  title: string;
  starts_at: Date;
  ends_at: Date;
  status: BookingStatus;
  created_at: Date;
  cancelled_at: Date | null;
}

const COLUMNS =
  "id, room_id, user_id, title, starts_at, ends_at, status, created_at, cancelled_at";

function toBooking(row: BookingRow): Booking {
  return {
    id: row.id,
    roomId: row.room_id,
    userId: row.user_id,
    title: row.title,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    status: row.status,
    createdAt: row.created_at,
    cancelledAt: row.cancelled_at,
  };
}

/**
 * Locks the room row until the surrounding transaction ends.
 * Returns false if the room does not exist.
 */
export async function lockRoom(tx: Db, roomId: string): Promise<boolean> {
  const result = await tx.query("SELECT id FROM rooms WHERE id = $1 FOR UPDATE", [roomId]);
  return result.rowCount === 1;
}

/**
 * Returns the room's bookings that overlap the given time range.
 * Ranges are half-open, so a booking that ends at 10:00 does not overlap one that starts at 10:00.
 * Pass `excludeBookingId` to leave one booking out, for example the one being moved.
 */
export async function findOverlapping(
  db: Db,
  roomId: string,
  startsAt: Date,
  endsAt: Date,
  excludeBookingId: string | null = null,
): Promise<Booking[]> {
  const result = await db.query<BookingRow>(
    `SELECT ${COLUMNS}
       FROM bookings
      WHERE room_id = $1
        AND status <> 'cancelled'
        AND starts_at < $3
        AND ends_at > $2
        AND id IS DISTINCT FROM $4
      ORDER BY starts_at`,
    [roomId, startsAt, endsAt, excludeBookingId],
  );
  return result.rows.map(toBooking);
}

export async function insert(db: Db, booking: NewBooking): Promise<Booking> {
  const result = await db.query<BookingRow>(
    `INSERT INTO bookings (room_id, user_id, title, starts_at, ends_at)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING ${COLUMNS}`,
    [booking.roomId, booking.userId, booking.title, booking.startsAt, booking.endsAt],
  );
  return toBooking(result.rows[0]!);
}

export async function findById(db: Db, id: string): Promise<Booking | null> {
  const result = await db.query<BookingRow>(`SELECT ${COLUMNS} FROM bookings WHERE id = $1`, [id]);
  const row = result.rows[0];
  return row ? toBooking(row) : null;
}

/**
 * Like findById, but also locks the booking row until the surrounding transaction ends.
 * Use it before changing a booking, so two requests cannot change the same booking at once.
 */
export async function findByIdForUpdate(tx: Db, id: string): Promise<Booking | null> {
  const result = await tx.query<BookingRow>(
    `SELECT ${COLUMNS} FROM bookings WHERE id = $1 FOR UPDATE`,
    [id],
  );
  const row = result.rows[0];
  return row ? toBooking(row) : null;
}

export async function markCancelled(db: Db, id: string): Promise<Booking> {
  const result = await db.query<BookingRow>(
    `UPDATE bookings
        SET status = 'cancelled', cancelled_at = now()
      WHERE id = $1
      RETURNING ${COLUMNS}`,
    [id],
  );
  return toBooking(result.rows[0]!);
}

/** Marks a booking as moved. The row is kept for history. */
export async function markRescheduled(tx: Db, id: string): Promise<void> {
  await tx.query("UPDATE bookings SET status = 'rescheduled' WHERE id = $1", [id]);
}
