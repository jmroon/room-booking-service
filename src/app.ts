import express, { type ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { bookingRoutes } from "./bookings/routes";
import { AppError } from "./errors";
import { reportRoutes } from "./reports/routes";

const handleError: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json({ error: "invalid request", issues: err.issues });
    return;
  }
  if (err instanceof AppError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  console.error(err);
  res.status(500).json({ error: "internal error" });
};

export function createApp() {
  const app = express();
  app.use(express.json());
  app.use(bookingRoutes);
  app.use(reportRoutes);
  app.use(handleError);
  return app;
}
