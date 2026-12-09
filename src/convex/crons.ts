import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.daily(
  "Purge dry-run des invites inactifs (28 jours)",
  { hourUTC: 3, minuteUTC: 17 },
  internal.guestCleanup.purgeInactiveGuests,
  { dryRun: true, limit: 100 },
);

export default crons;
