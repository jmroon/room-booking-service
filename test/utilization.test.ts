import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { cancelBooking, createBooking } from "../src/bookings/service";
import { pool } from "../src/db";
import { roomUtilization } from "../src/reports/utilization";
import { at, NOW, resetDb, type TestRooms } from "./helpers";

let rooms: TestRooms;

beforeEach(async () => {
  rooms = await resetDb();
});

afterAll(async () => {
  await pool.end();
});

function book(startsAt: Date, endsAt: Date) {
  return createBooking(
    { roomId: rooms.boardroom, userId: "ana", title: "Planning", startsAt, endsAt },
    NOW,
  );
}

describe("roomUtilization", () => {
  it("is zero for a room with no bookings", async () => {
    expect(await roomUtilization(rooms.boardroom, at(9), at(17))).toBe(0);
  });

  it("is the booked share of the window", async () => {
    await book(at(9), at(10));
    await book(at(13), at(14));

    expect(await roomUtilization(rooms.boardroom, at(9), at(17))).toBe(0.25);
  });

  it("only counts the part of a booking inside the window", async () => {
    await book(at(8), at(10));

    expect(await roomUtilization(rooms.boardroom, at(9), at(17))).toBe(0.125);
  });

  it("ignores cancelled bookings", async () => {
    await book(at(9), at(10));
    const cancelled = await book(at(13), at(15));
    await cancelBooking(cancelled.id, "ana");

    expect(await roomUtilization(rooms.boardroom, at(9), at(17))).toBe(0.125);
  });
});
