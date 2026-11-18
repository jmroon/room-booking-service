export type BookingStatus = "confirmed" | "cancelled" | "rescheduled";

export interface Booking {
  id: string;
  roomId: string;
  userId: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  status: BookingStatus;
  createdAt: Date;
  cancelledAt: Date | null;
  /** The booking this one replaced, if it was created by a reschedule. */
  rescheduledFrom: string | null;
}

export interface NewBooking {
  roomId: string;
  userId: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  rescheduledFrom?: string;
}
