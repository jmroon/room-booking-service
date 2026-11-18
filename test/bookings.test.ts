import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { cancelBooking, createBooking, getRoomSchedule } from "../src/bookings/service";
import { pool } from "../src/db";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "../src/errors";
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

describe("createBooking", () => {
  it("books a free slot", async () => {
    const booking = await book(rooms.boardroom, at(9), at(10));

    expect(booking).toMatchObject({
      roomId: rooms.boardroom,
      userId: "ana",
      status: "confirmed",
      startsAt: at(9),
      endsAt: at(10),
    });
  });

  it("rejects a slot that overlaps an existing booking", async () => {
    await book(rooms.boardroom, at(9), at(10));

    await expect(book(rooms.boardroom, at(9, 30), at(10, 30))).rejects.toThrow(ConflictError);
    await expect(book(rooms.boardroom, at(8, 30), at(11))).rejects.toThrow(ConflictError);
    await expect(book(rooms.boardroom, at(9, 15), at(9, 45))).rejects.toThrow(ConflictError);
  });

  it("allows back-to-back bookings", async () => {
    await book(rooms.boardroom, at(9), at(10));

    await expect(book(rooms.boardroom, at(10), at(11))).resolves.toBeDefined();
    await expect(book(rooms.boardroom, at(8), at(9))).resolves.toBeDefined();
  });

  it("allows the same time in a different room", async () => {
    await book(rooms.boardroom, at(9), at(10));

    await expect(book(rooms.huddle, at(9), at(10))).resolves.toBeDefined();
  });

  it("rejects slots that are in the past, inverted, or too long", async () => {
    await expect(book(rooms.boardroom, at(7), at(9))).rejects.toThrow(ValidationError);
    await expect(book(rooms.boardroom, at(10), at(9))).rejects.toThrow(ValidationError);
    await expect(book(rooms.boardroom, at(9), at(18))).rejects.toThrow(ValidationError);
  });

  it("rejects an unknown room", async () => {
    const unknownRoom = "00000000-0000-4000-8000-000000000000";

    await expect(book(unknownRoom, at(9), at(10))).rejects.toThrow(NotFoundError);
  });

  it("lets only one of several simultaneous requests for the same slot succeed", async () => {
    const attempts = await Promise.allSettled(
      ["ana", "ben", "chloe", "dev", "elif"].map((userId) =>
        book(rooms.boardroom, at(9), at(10), userId),
      ),
    );

    expect(attempts.filter((a) => a.status === "fulfilled")).toHaveLength(1);
    expect(await getRoomSchedule(rooms.boardroom, at(8), at(18))).toHaveLength(1);
  });
});

describe("cancelBooking", () => {
  it("cancels the booking and frees the slot", async () => {
    const booking = await book(rooms.boardroom, at(9), at(10));

    const cancelled = await cancelBooking(booking.id, "ana");

    expect(cancelled.status).toBe("cancelled");
    expect(cancelled.cancelledAt).toBeInstanceOf(Date);
    await expect(book(rooms.boardroom, at(9), at(10), "ben")).resolves.toBeDefined();
  });

  it("refuses to cancel someone else's booking", async () => {
    const booking = await book(rooms.boardroom, at(9), at(10));

    await expect(cancelBooking(booking.id, "ben")).rejects.toThrow(ForbiddenError);
  });
});

describe("getRoomSchedule", () => {
  it("lists the room's active bookings in the window, earliest first", async () => {
    const late = await book(rooms.boardroom, at(14), at(15));
    const early = await book(rooms.boardroom, at(9), at(10));
    const cancelled = await book(rooms.boardroom, at(11), at(12));
    await cancelBooking(cancelled.id, "ana");
    await book(rooms.huddle, at(9), at(10));

    const schedule = await getRoomSchedule(rooms.boardroom, at(8), at(18));

    expect(schedule.map((b) => b.id)).toEqual([early.id, late.id]);
  });
});
