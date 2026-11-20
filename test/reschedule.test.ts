import { afterAll, beforeEach, describe, expect, it } from "vitest";
import * as repo from "../src/bookings/repository";
import { createBooking, rescheduleBooking } from "../src/bookings/service";
import { pool } from "../src/db";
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
  it("moves a booking to a new time and room", async () => {
    const original = await book(rooms.boardroom, at(9), at(10));

    const moved = await rescheduleBooking(
      {
        bookingId: original.id,
        userId: "ana",
        roomId: rooms.huddle,
        startsAt: at(13),
        endsAt: at(14),
      },
      NOW,
    );

    expect(moved).toMatchObject({
      roomId: rooms.huddle,
      userId: "ana",
      title: "Planning",
      status: "confirmed",
      startsAt: at(13),
      endsAt: at(14),
    });
  });

  it("frees the original slot and keeps the original for history", async () => {
    const original = await book(rooms.boardroom, at(9), at(10));

    await rescheduleBooking(
      { bookingId: original.id, userId: "ana", startsAt: at(13), endsAt: at(14) },
      NOW,
    );

    const kept = await repo.findById(pool, original.id);
    expect(kept?.status).toBe("rescheduled");
  });
});
