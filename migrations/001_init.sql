CREATE TABLE rooms (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name      text NOT NULL UNIQUE,
  capacity  integer NOT NULL CHECK (capacity > 0)
);

CREATE TABLE bookings (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id       uuid NOT NULL REFERENCES rooms (id),
  user_id       text NOT NULL,
  title         text NOT NULL,
  starts_at     timestamptz NOT NULL,
  ends_at       timestamptz NOT NULL,
  status        text NOT NULL DEFAULT 'confirmed',
  created_at    timestamptz NOT NULL DEFAULT now(),
  cancelled_at  timestamptz,
  CONSTRAINT bookings_status_check CHECK (status IN ('confirmed', 'cancelled')),
  CONSTRAINT bookings_time_check CHECK (ends_at > starts_at)
);

-- Supports the overlap check and the room schedule, which both skip cancelled bookings.
CREATE INDEX bookings_room_active_idx
  ON bookings (room_id, starts_at, ends_at)
  WHERE status <> 'cancelled';
