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
}

export interface NewBooking {
  roomId: string;
  userId: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
}
