// /app/lib/iracing-season.ts
// Single source of truth for "which iRacing season / race week is it?".
//
// Two inputs, in order of preference:
//   1. The real season start reported by the iRacing API (when the user has a
//      session). The server returns it from /api/iracing/current-season and the
//      client registers it with `rememberSeasonStart`, so every
//      `getCurrentRaceWeek` call in the UI uses it.
//   2. A fallback rule: iRacing seasons are 13 weeks long (12 race weeks plus
//      week 13) and reset on Tuesdays at 00:00 GMT. Starting from a known
//      season start, every later (or earlier) season is extrapolated in steps of
//      13 weeks. S1 of a year starts in December of the previous year.
//
// If iRacing ever shifts the calendar (an extra week around the holidays, for
// example), add the real start date to SEASON_ANCHORS. Nothing else needs to
// change.
//
// This module has no imports and runs on both the server and the client.

export const RACE_WEEKS_PER_SEASON = 12;
export const WEEKS_PER_SEASON = 13;

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;
const SEASON_MS = WEEKS_PER_SEASON * WEEK_MS;

// Confirmed season start dates (UTC, always a Tuesday).
const SEASON_ANCHORS: { year: number; quarter: number; start: string }[] = [
  { year: 2026, quarter: 3, start: "2026-06-16" },
];

export interface SeasonRef {
  season_year: number;
  season_quarter: number;
}

export interface CurrentSeason extends SeasonRef {
  /** Season start, ISO date (YYYY-MM-DD, UTC). */
  start_date: string;
  /** Current race week, 0-indexed like race_week_num. null outside weeks 1–12. */
  race_week: number | null;
  max_weeks: number;
  source: "iracing" | "rule";
}

function seasonIndex(year: number, quarter: number): number {
  return year * 4 + (quarter - 1);
}

function fromIndex(idx: number): SeasonRef {
  return { season_year: Math.floor(idx / 4), season_quarter: (idx % 4) + 1 };
}

function parseUtcDate(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) {
    const d = new Date(iso);
    return isNaN(d.getTime()) ? null : d;
  }
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

export function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

const anchors = SEASON_ANCHORS.map((a) => ({
  idx: seasonIndex(a.year, a.quarter),
  start: parseUtcDate(a.start)!.getTime(),
})).sort((a, b) => a.idx - b.idx);

// Season starts learned at runtime from the iRacing API.
const learnedStarts = new Map<number, number>();

/**
 * Registers a real season start (from the iRacing API). Later calls to
 * getSeasonStartDate / getCurrentRaceWeek for that season use it.
 */
export function rememberSeasonStart(
  year: number,
  quarter: number,
  startDate: string | null | undefined,
): void {
  if (!startDate) return;
  const d = parseUtcDate(startDate);
  if (d) learnedStarts.set(seasonIndex(year, quarter), d.getTime());
}

/** Start of a season: learned from the API if known, otherwise the rule. */
export function getSeasonStartDate(
  year: number,
  quarter: number,
  scheduleStartDate?: string,
): Date {
  if (scheduleStartDate) {
    const d = parseUtcDate(scheduleStartDate);
    if (d) return d;
  }
  const idx = seasonIndex(year, quarter);
  const learned = learnedStarts.get(idx);
  if (learned !== undefined) return new Date(learned);

  // Nearest anchor at or before the season, else the earliest one.
  let anchor = anchors[0];
  for (const a of anchors) if (a.idx <= idx) anchor = a;
  return new Date(anchor.start + (idx - anchor.idx) * SEASON_MS);
}

/** The season running at `now`, by the fallback rule. */
export function getSeasonByRule(now: Date = new Date()): SeasonRef {
  const t = now.getTime();
  let anchor = anchors[0];
  for (const a of anchors) if (a.start <= t) anchor = a;
  const offset = Math.floor((t - anchor.start) / SEASON_MS);
  return fromIndex(anchor.idx + offset);
}

/**
 * Current race week (0-indexed, same as race_week_num) for a season, or null
 * before the season starts or after its 12 race weeks.
 */
export function getCurrentRaceWeek(
  year: number,
  quarter: number,
  scheduleStartDate?: string,
  now: Date = new Date(),
): number | null {
  const start = getSeasonStartDate(year, quarter, scheduleStartDate);
  const elapsed = now.getTime() - start.getTime();
  if (elapsed < 0) return null;
  const week = Math.floor(elapsed / WEEK_MS);
  if (week >= RACE_WEEKS_PER_SEASON) return null;
  return week;
}

/** Full description of the current season by the fallback rule. */
export function getCurrentSeasonByRule(now: Date = new Date()): CurrentSeason {
  const s = getSeasonByRule(now);
  const start = getSeasonStartDate(s.season_year, s.season_quarter);
  return {
    ...s,
    start_date: toIsoDate(start),
    race_week: getCurrentRaceWeek(s.season_year, s.season_quarter, undefined, now),
    max_weeks: WEEKS_PER_SEASON,
    source: "rule",
  };
}

/**
 * Works out the current season from the iRacing `series/seasons` payload:
 * the (year, quarter) shared by most already-started, active seasons, with its
 * most common start date and race week. Returns null if the payload has none.
 */
export function deriveCurrentSeason(
  seasons: any[],
  now: Date = new Date(),
): CurrentSeason | null {
  const groups = new Map<
    number,
    { count: number; starts: Map<string, number>; weeks: Map<number, number> }
  >();

  for (const s of seasons ?? []) {
    if (s?.active === false) continue;
    const year = Number(s?.season_year ?? s?.race_season?.season_year);
    const quarter = Number(s?.season_quarter ?? s?.race_season?.season_quarter);
    if (!year || quarter < 1 || quarter > 4) continue;

    const rawStart: string | undefined =
      s?.start_date ?? s?.schedules?.[0]?.start_date;
    const start = rawStart ? parseUtcDate(rawStart) : null;
    if (start && start.getTime() > now.getTime()) continue; // not started yet

    const idx = seasonIndex(year, quarter);
    const g = groups.get(idx) ?? { count: 0, starts: new Map(), weeks: new Map() };
    g.count++;
    if (start) {
      const key = toIsoDate(start);
      g.starts.set(key, (g.starts.get(key) ?? 0) + 1);
    }
    if (typeof s?.race_week === "number") {
      g.weeks.set(s.race_week, (g.weeks.get(s.race_week) ?? 0) + 1);
    }
    groups.set(idx, g);
  }

  if (groups.size === 0) return null;

  const mode = <K>(m: Map<K, number>): K | undefined => {
    let best: K | undefined;
    let n = -1;
    m.forEach((c, k) => {
      if (c > n) {
        n = c;
        best = k;
      }
    });
    return best;
  };

  let bestIdx = -1;
  let bestCount = -1;
  groups.forEach((g, idx) => {
    if (g.count > bestCount || (g.count === bestCount && idx > bestIdx)) {
      bestIdx = idx;
      bestCount = g.count;
    }
  });

  const g = groups.get(bestIdx)!;
  const ref = fromIndex(bestIdx);
  const startDate =
    mode(g.starts) ??
    toIsoDate(getSeasonStartDate(ref.season_year, ref.season_quarter));
  const computedWeek = getCurrentRaceWeek(
    ref.season_year,
    ref.season_quarter,
    startDate,
    now,
  );
  const apiWeek = mode(g.weeks);

  return {
    ...ref,
    start_date: startDate,
    race_week:
      apiWeek !== undefined && apiWeek >= 0 && apiWeek < RACE_WEEKS_PER_SEASON
        ? apiWeek
        : computedWeek,
    max_weeks: WEEKS_PER_SEASON,
    source: "iracing",
  };
}
