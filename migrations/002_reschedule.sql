-- Moving a booking keeps the original row for history, marked as rescheduled.
ALTER TABLE bookings DROP CONSTRAINT bookings_status_check;
ALTER TABLE bookings
  ADD CONSTRAINT bookings_status_check
  CHECK (status IN ('confirmed', 'cancelled', 'rescheduled'));
