-- Rescheduling keeps the original booking for history and links the new one back to it.
ALTER TABLE bookings DROP CONSTRAINT bookings_status_check;
ALTER TABLE bookings
  ADD CONSTRAINT bookings_status_check
  CHECK (status IN ('confirmed', 'cancelled', 'rescheduled'));

ALTER TABLE bookings ADD COLUMN rescheduled_from uuid REFERENCES bookings (id);
