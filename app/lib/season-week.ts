// /app/lib/season-week.ts
// Kept for existing imports. Season and week logic lives in ./iracing-season.

export { getSeasonStartDate, getCurrentRaceWeek } from "./iracing-season";

/**
 * Returns a human-readable label for the current week status.
 */
export function getWeekLabel(weekNum: number): string {
  return `Week ${weekNum + 1}`;
}
