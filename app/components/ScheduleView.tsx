"use client";
// /app/components/ScheduleView.tsx

import { displaySeriesName } from "../lib/tokens";
import { useState } from "react";
import {
  CalendarClock,
  X,
  Flag,
  Clock,
  Trophy,
  Wrench,
  Download,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { useIsMobile } from "../lib/useBreakpoint";
import { getNextRaceCountdown } from "../lib/race-time";

// Week · Series · Track · Details · Next · remove
const GRID = "64px minmax(0,1.2fr) minmax(0,1fr) 210px 72px 36px";
import type { SeriesSeason } from "../types/iracing";
import { getCurrentRaceWeek } from "../lib/season-week";
import { useTheme } from "../lib/theme";
import { useT } from "../lib/i18n";
import {
  downloadICS,
  buildEvents,
  googleCalendarUrl,
} from "../lib/export-calendar";
const CATEGORY_ACCENT: Record<string, string> = {
  "Sports Car": "#3B9EFF",
  "Formula Car": "#A855F7",
  Oval: "#F97316",
  "Dirt Oval": "#EAB308",
  "Dirt Road": "#22C55E",
};

const LICENSE_CONFIG = {
  0: { label: "Rookie", color: "#FF4444" },
  1: { label: "D", color: "#F97316" },
  2: { label: "C", color: "#EAB308" },
  3: { label: "B", color: "#22C55E" },
  4: { label: "A", color: "#E8002D" },
  5: { label: "PRO", color: "#A855F7" },
} as const;

function getSessionDuration(series: SeriesSeason): string {
  const td = series.race_time_descriptors;
  if (!td?.[0]?.session_minutes) return "—";
  const mins = td[0].session_minutes;
  if (mins >= 60)
    return `${Math.floor(mins / 60)}h${mins % 60 > 0 ? ` ${mins % 60}m` : ""}`;
  return `${mins}m`;
}

interface Props {
  series: SeriesSeason[]; // todas las series de la temporada
  scheduledIds: number[]; // series_ids marcadas por el usuario
  onRemove: (id: number) => void;
  onSeriesClick: (s: SeriesSeason) => void;
}

export default function ScheduleView({
  series,
  scheduledIds,
  onRemove,
  onSeriesClick,
}: Props) {
  const { theme } = useTheme();
  const { t, lang } = useT();
  const isDark = theme === "dark";
  const [exported, setExported] = useState(false);
  const [showPast, setShowPast] = useState(false);
  const isMobile = useIsMobile();

  const T = {
    border: isDark ? "#1A1A26" : "#E0E0E8",
    cardBg: isDark ? "#0D0D12" : "#FFFFFF",
    cardBorder: isDark ? "#1E1E2A" : "#E0E0E8",
    rowBg: isDark ? "#0F0F14" : "rgba(0,0,0,0.02)",
    rowBorder: isDark ? "#141418" : "rgba(0,0,0,0.06)",
    text: isDark ? "rgba(255,255,255,0.88)" : "#222230",
    textMuted: isDark ? "#9A9AAA" : "#6B6B7B",
    textFaint: isDark ? "#444455" : "#CCCCDD",
    weekHdrBg: isDark ? "#111118" : "rgba(0,0,0,0.04)",
    weekHdrBorder: isDark ? "#1A1A26" : "#E0E0E8",
    emptyBg: isDark ? "#0F0F14" : "rgba(0,0,0,0.02)",
    emptyBorder: isDark ? "#1A1A26" : "#E0E0E8",
    removeBtn: isDark ? "#1A1A26" : "rgba(0,0,0,0.05)",
    removeBtnBorder: isDark ? "rgba(255,255,255,0.12)" : "#E0E0E8",
    flagColor: isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)",
  };

  const scheduled = series.filter((s) => scheduledIds.includes(s.series_id));

  // Empty state
  if (scheduled.length === 0) {
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "96px 0",
          gap: 16,
          textAlign: "center",
        }}
      >
        <div
          style={{
            width: 72,
            height: 72,
            borderRadius: 20,
            background: T.emptyBg,
            border: `1px solid ${T.emptyBorder}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: T.textFaint,
          }}
        >
          <CalendarClock size={30} strokeWidth={1.5} />
        </div>
        <p
          style={{
            fontFamily: "var(--font-body)",
            fontSize: 20,
            fontWeight: 800,
            color: T.text,
            margin: 0,
          }}
        >
          {t.noSchedule}
        </p>
        <p
          style={{ fontSize: 14, color: T.textMuted, margin: 0, maxWidth: 320 }}
        >
          {t.noScheduleHint}
        </p>
      </div>
    );
  }

  // Build week-by-week view
  const weekCounts = scheduled.map((s) =>
    Array.isArray(s.schedules) ? s.schedules.length : 0,
  );
  const maxWeeks = weekCounts.length > 0 ? Math.max(...weekCounts, 1) : 0;
  const currentWeek =
    scheduled.length > 0
      ? getCurrentRaceWeek(
          scheduled[0].season_year,
          scheduled[0].season_quarter,
        )
      : null;

  // Group by week: for each week, collect which scheduled series are racing
  const weeks = Array.from({ length: maxWeeks }, (_, wi) => ({
    weekNum: wi,
    isActive: currentWeek === wi,
    isPast: currentWeek !== null && wi < currentWeek,
    entries: scheduled
      .filter((s) => {
        if (!Array.isArray(s.schedules)) return false;
        // Try by index first, then by race_week_num
        return (
          s.schedules[wi] ??
          s.schedules.find((w: any) => w.race_week_num === wi)
        );
      })
      .map((s) => {
        const week =
          s.schedules[wi] ??
          s.schedules.find((w: any) => w.race_week_num === wi);
        return {
          series: s,
          track: week?.track ?? null,
          startDate: (week?.start_date as string | undefined) || null,
        };
      }),
  })).filter((w) => w.entries.length > 0); // only show weeks with something scheduled

  const upcomingWeeks = weeks.filter((w) => !w.isPast);
  // Nothing left this season → show the past weeks instead of an empty table.
  const onlyPast = upcomingWeeks.length === 0;
  const pastCount = onlyPast ? 0 : weeks.length - upcomingWeeks.length;
  const visibleWeeks = showPast || onlyPast ? weeks : upcomingWeeks;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      {/* Header summary */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <CalendarClock size={18} color="#E8002D" />
          <span
            style={{
              fontFamily: "var(--font-body)",
              fontWeight: 800,
              fontSize: 18,
              color: "var(--text-primary)",
            }}
          >
            {t.mySchedule}
          </span>
        </div>
        <span
          style={{
            fontFamily: "var(--font-display)",
            fontSize: 12,
            color: T.textMuted,
          }}
        >
          {t.activeWeeks(scheduled.length, weeks.length)}
        </span>

        {/* Series pills */}
        <div
          style={{ display: "flex", gap: 6, flexWrap: "wrap", marginLeft: 8 }}
        >
          {scheduled.map((s) => {
            const accent = CATEGORY_ACCENT[s.category ?? ""] ?? "#3B9EFF";
            return (
              <span
                key={s.series_id}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  padding: "3px 10px",
                  borderRadius: 20,
                  background: accent + "15",
                  border: `1px solid ${accent}35`,
                  fontFamily: "var(--font-display)",
                  fontSize: 10,
                  fontWeight: 700,
                  color: accent,
                }}
              >
                {s.series_short_name ??
                  (s.series_name ?? "").split(" ").slice(0, 2).join(" ")}
                <button
                  onClick={() => onRemove(s.series_id)}
                  style={{
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    color: "inherit",
                    padding: 0,
                    display: "flex",
                    lineHeight: 1,
                  }}
                >
                  <X size={10} />
                </button>
              </span>
            );
          })}
        </div>

        {/* Export buttons */}
        <div
          style={{ display: "flex", gap: 6, marginLeft: "auto", flexShrink: 0 }}
        >
          <button
            onClick={() => {
              downloadICS(scheduled);
              setExported(true);
              setTimeout(() => setExported(false), 2500);
            }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "7px 14px",
              borderRadius: 10,
              cursor: "pointer",
              border: `1px solid ${exported ? "rgba(34,197,94,0.4)" : T.cardBorder}`,
              background: exported ? "rgba(34,197,94,0.1)" : T.cardBg,
              color: exported ? "#22C55E" : T.textMuted,
              fontFamily: "var(--font-body)",
              fontWeight: 600,
              fontSize: 13,
              transition: "all 0.2s",
            }}
          >
            {exported ? <Check size={13} /> : <Download size={13} />}
            {exported ? t.exportedIcal : t.exportIcal}
          </button>
          {buildEvents(scheduled).length > 0 && (
            <a
              href={googleCalendarUrl(buildEvents(scheduled)[0])}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "7px 14px",
                borderRadius: 10,
                border: "1px solid rgba(66,133,244,0.4)",
                background: "rgba(66,133,244,0.08)",
                color: "#4285F4",
                fontFamily: "var(--font-body)",
                fontWeight: 600,
                fontSize: 13,
                textDecoration: "none",
              }}
            >
              <Calendar size={13} /> {t.exportGcal}
            </a>
          )}
        </div>
      </div>

      {/* Past weeks toggle — the list opens on the current week */}
      {pastCount > 0 && (
        <button
          onClick={() => setShowPast((v) => !v)}
          style={{
            alignSelf: "flex-start",
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: "8px 14px",
            minHeight: 36,
            borderRadius: 10,
            border: `1px solid ${T.cardBorder}`,
            background: T.cardBg,
            color: T.textMuted,
            fontFamily: "var(--font-body)",
            fontWeight: 600,
            fontSize: 13,
            cursor: "pointer",
          }}
        >
          {showPast ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          {showPast ? t.hidePastWeeks : t.showPastWeeks(pastCount)}
        </button>
      )}

      {/* Compact table: one row per (week, series) */}
      <div
        role="table"
        aria-label={t.mySchedule}
        style={{
          border: `1px solid ${T.cardBorder}`,
          borderRadius: 12,
          overflow: "hidden",
          background: T.cardBg,
        }}
      >
        {!isMobile && (
          <div
            role="row"
            style={{
              display: "grid",
              gridTemplateColumns: GRID,
              alignItems: "center",
              gap: 12,
              padding: "10px 14px",
              borderBottom: `1px solid ${T.cardBorder}`,
              background: T.weekHdrBg,
            }}
          >
            {[t.calendarWeek, t.colSeries, t.colTrack, t.colDetails, t.next, ""].map(
              (h, i) => (
                <span
                  key={i}
                  role="columnheader"
                  style={{
                    fontFamily: "var(--font-display)",
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: "0.1em",
                    textTransform: "uppercase",
                    color: T.textMuted,
                  }}
                >
                  {h}
                </span>
              ),
            )}
          </div>
        )}

        {visibleWeeks.map((week) =>
          week.entries.map(({ series: s, track, startDate }, ei) => {
            const accent = CATEGORY_ACCENT[s.category ?? ""] ?? "#3B9EFF";
            const lic =
              LICENSE_CONFIG[s.minLicenseLevel as keyof typeof LICENSE_CONFIG] ??
              LICENSE_CONFIG[0];
            const duration = getSessionDuration(s);
            const next = week.isActive
              ? getNextRaceCountdown(s)
              : startDate
                ? new Date(startDate).toLocaleDateString(lang, {
                    day: "numeric",
                    month: "short",
                  })
                : null;
            const firstOfWeek = ei === 0;
            const lastOfWeek = ei === week.entries.length - 1;

            const weekCell = firstOfWeek ? (
              <span
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 3,
                  fontFamily: "var(--font-display)",
                  fontSize: 12,
                  fontWeight: 700,
                  color: week.isActive ? "#22C55E" : week.isPast ? T.textMuted : T.text,
                }}
              >
                W{week.weekNum + 1}
                {week.isActive && (
                  <span style={{ fontSize: 9, letterSpacing: "0.08em" }}>
                    {t.now}
                  </span>
                )}
              </span>
            ) : (
              <span />
            );

            const seriesCell = (
              <span style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                <span
                  aria-hidden
                  style={{ width: 8, height: 8, borderRadius: "50%", background: accent, flexShrink: 0 }}
                />
                <span
                  title={s.series_name}
                  style={{
                    fontFamily: "var(--font-body)",
                    fontWeight: 700,
                    fontSize: 14,
                    color: "var(--text-primary)",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {displaySeriesName(s.series_name)}
                </span>
              </span>
            );

            const trackCell = (
              <span
                style={{
                  fontSize: 13,
                  fontWeight: week.isActive ? 700 : 500,
                  color: T.text,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  minWidth: 0,
                }}
              >
                {track?.track_name ?? "—"}
                {track?.config_name && (
                  <span style={{ color: T.textMuted, fontSize: 11, marginLeft: 6 }}>
                    {track.config_name}
                  </span>
                )}
              </span>
            );

            const detailsCell = (
              <span style={{ display: "flex", gap: 5, flexWrap: "wrap", alignItems: "center" }}>
                <span
                  style={{
                    padding: "2px 8px",
                    borderRadius: 20,
                    fontSize: 11,
                    fontWeight: 700,
                    fontFamily: "var(--font-display)",
                    background: lic.color + "22",
                    border: `1px solid ${lic.color}40`,
                    color: lic.color,
                  }}
                >
                  {lic.label}
                </span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, color: T.textMuted }}>
                  <Wrench size={11} /> {s.fixed_setup ? t.fixed : t.open}
                </span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, color: T.textMuted }}>
                  <Clock size={11} /> {duration}
                </span>
                {s.official && (
                  <span title={t.official} style={{ display: "inline-flex", color: "#EAB308" }}>
                    <Trophy size={12} />
                  </span>
                )}
              </span>
            );

            const nextCell = (
              <span
                style={{
                  fontFamily: "var(--font-display)",
                  fontSize: 12,
                  fontWeight: 700,
                  color: week.isActive && next ? "#3B9EFF" : T.textMuted,
                  whiteSpace: "nowrap",
                }}
              >
                {next ?? "—"}
              </span>
            );

            const removeBtn = (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(s.series_id);
                }}
                title={t.removeFromSchedule}
                aria-label={t.removeFromSchedule}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 36,
                  height: 36,
                  borderRadius: 8,
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                  color: T.textMuted,
                }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLElement).style.color = "#EF4444";
                  (e.currentTarget as HTMLElement).style.background = "rgba(239,68,68,0.1)";
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLElement).style.color = T.textMuted;
                  (e.currentTarget as HTMLElement).style.background = "transparent";
                }}
              >
                <X size={14} />
              </button>
            );

            return (
              <div
                key={`${week.weekNum}-${s.series_id}`}
                role="row"
                onClick={() => onSeriesClick(s)}
                style={{
                  display: "grid",
                  gridTemplateColumns: isMobile ? "44px minmax(0,1fr) 36px" : GRID,
                  alignItems: "center",
                  gap: isMobile ? 10 : 12,
                  padding: isMobile ? "10px 8px 10px 12px" : "8px 14px",
                  cursor: "pointer",
                  background: week.isActive ? "rgba(34,197,94,0.07)" : "transparent",
                  borderTop:
                    firstOfWeek && !(week === visibleWeeks[0])
                      ? `1px solid ${T.cardBorder}`
                      : "none",
                  borderBottom: !lastOfWeek ? `1px solid ${T.rowBorder}` : "none",
                  opacity: week.isPast ? 0.75 : 1,
                }}
              >
                {weekCell}
                {isMobile ? (
                  <span style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
                    {seriesCell}
                    {trackCell}
                    <span style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                      {detailsCell}
                      {next && nextCell}
                    </span>
                  </span>
                ) : (
                  <>
                    {seriesCell}
                    {trackCell}
                    {detailsCell}
                    {nextCell}
                  </>
                )}
                {removeBtn}
              </div>
            );
          }),
        )}
      </div>
    </div>
  );
}
