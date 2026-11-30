// /app/lib/race-time.ts — Countdown to a series' next race session (shared by
// the series card and Mi Horario).

import type { SeriesSeason } from "../types/iracing";
import { getCurrentRaceWeek } from "./season-week";

export function getNextRaceCountdown(series: SeriesSeason): string | null {
  if (series.next_race_session) {
    const diff = new Date(series.next_race_session).getTime() - Date.now();
    if (diff > 0) return formatCountdown(diff);
  }

  const currentWeek = getCurrentRaceWeek(
    series.season_year,
    series.season_quarter,
  );
  if (currentWeek !== null) {
    const schedule = series.schedules?.[currentWeek];
    if (schedule?.start_date) {
      const diff = new Date(schedule.start_date).getTime() - Date.now();
      if (diff > 0) return formatCountdown(diff);
    }
  }

  const rtd = series.race_time_descriptors?.[0];
  if (rtd?.start_time) {
    const [hStr, mStr] = rtd.start_time.split(":");
    if (hStr) {
      const now = new Date();
      const candidate = new Date(now);
      candidate.setUTCHours(parseInt(hStr), parseInt(mStr || "0"), 0, 0);
      if (candidate.getTime() <= now.getTime())
        candidate.setUTCDate(candidate.getUTCDate() + 1);
      return formatCountdown(candidate.getTime() - now.getTime());
    }
  }
  return null;
}

export function formatCountdown(ms: number): string {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  if (h >= 48) return `${Math.floor(h / 24)}d`;
  if (h >= 1) return `${h}h ${m}m`;
  return `${m}m`;
}
