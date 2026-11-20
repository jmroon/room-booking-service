# room-booking-service

Books shared meeting rooms. The office web app and the lobby tablets call this service to
create and cancel bookings, and the facilities dashboard reads room utilization from it.

## API

All requests come through the SSO gateway, which sets `x-user-id`.

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/bookings` | Book a room for a time range |
| `PATCH` | `/bookings/:id` | Move a booking to a new time and/or room |
| `DELETE` | `/bookings/:id` | Cancel your own booking |
| `GET` | `/rooms/:roomId/bookings?from=&to=` | A room's schedule for a window |
| `GET` | `/rooms/:roomId/utilization?from=&to=` | Share of a window the room was booked |

Timestamps are ISO 8601 with an offset, for example `2030-01-07T09:00:00Z`.

## Rules

- A room can only have one active booking at any moment. Back-to-back bookings are fine.
- Bookings cannot start in the past or run longer than 8 hours.
- Only the person who made a booking can cancel it.
- Cancelled bookings are kept for history and never block a slot.
- Moving a booking releases its original slot. The original is kept for history.

## Reading the code

- Requests go route, then service, then repository. `src/bookings/service.ts` holds the rules.
- Routes validate every id and request body with zod before calling the service, and
  `requireUser` returns the id of the signed-in user.
- `withTransaction(fn)` runs `fn` in one database transaction. It commits when `fn` returns
  and rolls everything back if `fn` throws.
- `lockRoom` and `findByIdForUpdate` lock one row until that transaction ends. A second
  request that wants the same row waits there, then carries on from the next line.
- In SQL strings, `$1`, `$2` and so on are parameters, filled from the array that follows.
- A new booking gets status `confirmed` from the column default.

## Development

```sh
docker compose up -d   # Postgres on localhost:5432
npm install
npm run migrate
npm run dev
```

```sh
npm run typecheck
npm test               # runs against the same database and rebuilds its schema
```

## Layout

- `migrations/`: SQL migrations, applied in file name order
- `src/bookings/`: booking routes, rules, and queries
- `src/reports/`: read-only queries for the facilities dashboard
- `test/`: integration tests against a real Postgres
