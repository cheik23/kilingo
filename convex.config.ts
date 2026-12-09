import { cronJobs } from "convex/server";
import { internal } from "./src/convex/_generated/api";

const crons = cronJobs();

crons.weekly(
  "Finalize KILINGO weekly leaderboard and leagues",
  { dayOfWeek: "Sunday", hourUTC: 23, minuteUTC: 59 },
  internal.leaderboard.finalizeWeek,
  {},
);

/* Invités temporaires : 28 jours d'inactivité. Le Cron est livré en
   DRY-RUN — il compte, il ne supprime pas. L'activation réelle est un
   changement distinct (`dryRun: false`) qui exige une validation humaine. */
crons.daily(
  "Purge dry-run des invites inactifs (28 jours)",
  { hourUTC: 3, minuteUTC: 17 },
  internal.guestCleanup.purgeInactiveGuests,
  { dryRun: true, limit: 100 },
);

export default crons;
