import { afterAll, beforeEach, describe, expect, it } from "vitest";
import * as repo from "../src/bookings/repository";
import { createBooking, rescheduleBooking } from "../src/bookings/service";
import { pool } from "../src/db";
import { ConflictError, NotFoundError, ValidationError } from "../src/errors";
import { at, NOW, resetDb, type TestRooms } from "./helpers";

let rooms: TestRooms;

beforeEach(async () => {
  rooms = await resetDb();
});

afterAll(async () => {
  await pool.end();
});

function book(roomId: string, startsAt: Date, endsAt: Date, userId = "ana") {
  return createBooking({ roomId, userId, title: "Planning", startsAt, endsAt }, NOW);
}

describe("rescheduleBooking", () => {
  it("moves a booking to a free slot", async () => {
    const original = await book(rooms.boardroom, at(9), at(10));

    const moved = await rescheduleBooking(
      { bookingId: original.id, userId: "ana", startsAt: at(13), endsAt: at(14) },
      NOW,
    );

    expect(moved).toMatchObject({
      roomId: rooms.boardroom,
      userId: "ana",
      title: "Planning",
      status: "confirmed",
      startsAt: at(13),
      endsAt: at(14),
      rescheduledFrom: original.id,
    });
  });

  it("rejects a move into a slot that is already booked", async () => {
    const original = await book(rooms.boardroom, at(9), at(10));
    await book(rooms.boardroom, at(11), at(12), "ben");

    await expect(
      rescheduleBooking(
        { bookingId: original.id, userId: "ana", startsAt: at(11, 30), endsAt: at(12, 30) },
        NOW,
      ),
    ).rejects.toThrow(ConflictError);
  });

  it("lets a booking shift within its own slot", async () => {
    const original = await book(rooms.boardroom, at(9), at(10));

    const moved = await rescheduleBooking(
      { bookingId: original.id, userId: "ana", startsAt: at(9, 30), endsAt: at(10, 30) },
      NOW,
    );

    expect(moved.startsAt).toEqual(at(9, 30));
    expect(moved.endsAt).toEqual(at(10, 30));
  });

  it("moves a booking to another room", async () => {
    const original = await book(rooms.boardroom, at(9), at(10));

    const moved = await rescheduleBooking(
      { bookingId: original.id, userId: "ana", roomId: rooms.huddle },
      NOW,
    );

    expect(moved.roomId).toBe(rooms.huddle);
    expect(moved.startsAt).toEqual(at(9));
    expect(moved.endsAt).toEqual(at(10));
  });

  it("frees the original slot and keeps the original for history", async () => {
    const original = await book(rooms.boardroom, at(9), at(10));

    await rescheduleBooking(
      { bookingId: original.id, userId: "ana", startsAt: at(13), endsAt: at(14) },
      NOW,
    );

    const kept = await repo.findById(pool, original.id);
    expect(kept).not.toBeNull();
    expect(kept?.status).toBe("rescheduled");
  });

  it("rejects a new slot that is not bookable", async () => {
    const original = await book(rooms.boardroom, at(9), at(10));

    await expect(
      rescheduleBooking(
        { bookingId: original.id, userId: "ana", startsAt: at(6), endsAt: at(7) },
        NOW,
      ),
    ).rejects.toThrow(ValidationError);
  });

  it("fails for a booking that does not exist", async () => {
    await expect(
      rescheduleBooking(
        { bookingId: "00000000-0000-4000-8000-000000000000", userId: "ana", startsAt: at(13) },
        NOW,
      ),
    ).rejects.toThrow(NotFoundError);
  });
});
