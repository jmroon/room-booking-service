import { pool } from "../src/db";

/** The fixed "current time" the tests pass to the service: 08:00 UTC on the test day. */
export const NOW = new Date("2030-01-07T08:00:00Z");

/** A time on the test day, in UTC. */
export function at(hour: number, minute = 0): Date {
  return new Date(Date.UTC(2030, 0, 7, hour, minute));
}

export interface TestRooms {
  boardroom: string;
  huddle: string;
}

/** Empties the database and creates two rooms. Returns their ids. */
export async function resetDb(): Promise<TestRooms> {
  await pool.query("TRUNCATE bookings, rooms");
  const result = await pool.query<{ id: string; name: string }>(
    `INSERT INTO rooms (name, capacity)
     VALUES ('Boardroom', 12), ('Huddle', 4)
     RETURNING id, name`,
  );
  const idOf = (name: string) => result.rows.find((room) => room.name === name)!.id;
  return { boardroom: idOf("Boardroom"), huddle: idOf("Huddle") };
}
