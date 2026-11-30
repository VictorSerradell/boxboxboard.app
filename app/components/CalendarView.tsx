"use client";
import { CATEGORY_STYLES, displaySeriesName } from "../lib/tokens";
import { useT } from "../lib/i18n";
import { useIsMobile } from "../lib/useBreakpoint";
// /app/components/CalendarView.tsx
// Vista de calendario global — filas = semanas, columnas = series

import { Fragment, useEffect, useRef, useState } from "react";
import type { SeriesSeason } from "../types/iracing";
import { getCurrentRaceWeek } from "../lib/season-week";
import { useTheme } from "../lib/theme";

const CATEGORY_ACCENT: Record<string, string> = {
  "Sports Car": "#3B9EFF",
  "Formula Car": "#A855F7",
  Oval: "#F97316",
  "Dirt Oval": "#EAB308",
  "Dirt Road": "#22C55E",
};

const CATEGORY_ORDER = [
  "Sports Car",
  "Formula Car",
  "Oval",
  "Dirt Oval",
  "Dirt Road",
];

interface Props {
  series: SeriesSeason[];
  /** Length of the season (12 race weeks + week 13). Rows never exceed it. */
  seasonWeeks?: number;
  onSeriesClick: (s: SeriesSeason) => void;
}

export default function CalendarView({
  series,
  seasonWeeks = 13,
  onSeriesClick,
}: Props) {
  const { theme } = useTheme();
  const { t } = useT();
  const isMobile = useIsMobile();
  const isDark = theme === "dark";
  const [hoveredRow, setHoveredRow] = useState<number | null>(null);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  const T = {
    bg: isDark ? "#080808" : "#F5F5F7",
    tableBg: isDark ? "#0D0D12" : "#FFFFFF",
    headerBg: isDark ? "#111118" : "#F8FAFC",
    border: isDark ? "#161620" : "rgba(0,0,0,0.07)",
    borderStrong: isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.12)",
    rowBg: isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.01)",
    rowBgAlt: isDark ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.025)",
    rowHover: isDark ? "#141418" : "rgba(0,0,0,0.04)",
    colHover: isDark ? "rgba(232,0,45,0.1)" : "rgba(232,0,45,0.1)",
    cellHover: isDark ? "rgba(232,0,45,0.1)" : "rgba(232,0,45,0.1)",
    text: isDark ? "#F8FAFC" : "#0F172A",
    textMuted: isDark ? "#CBD5E1" : "#334155",
    textFaint: isDark ? "#94A3B8" : "#64748B",
    weekLabel: isDark ? "#CBD5E1" : "#334155",
    trackName: isDark ? "#F1F5F9" : "#1E293B",
    configName: isDark ? "#94A3B8" : "#475569",
    emptyCell: isDark ? "rgba(255,255,255,0.015)" : "rgba(0,0,0,0.015)",
    chipBg: isDark ? "#161620" : "rgba(0,0,0,0.05)",
    chipBorder: isDark ? "rgba(255,255,255,0.10)" : "#CBD5E1",
    chipColor: isDark ? "#CBD5E1" : "#334155",
    stickyBg: isDark ? "#0D0D12" : "#FFFFFF",
    rowHoverSolid: isDark ? "#16161D" : "#F1F5F9",
    activeHeaderBg: isDark ? "#0F1D14" : "#ECFDF3",
  };

  // Sort series by category order, then by name
  const sorted = [...series].sort((a, b) => {
    const ai = CATEGORY_ORDER.indexOf(a.category ?? "");
    const bi = CATEGORY_ORDER.indexOf(b.category ?? "");
    if (ai !== bi) return ai - bi;
    return (a.series_name ?? "").localeCompare(b.series_name ?? "");
  });

  const filtered = activeCategory
    ? sorted.filter((s) => s.category === activeCategory)
    : sorted;

  // Max weeks across all series — guard against empty/invalid schedules
  const weekCounts = filtered.map((s) =>
    Array.isArray(s.schedules) ? s.schedules.length : 0,
  );
  // Some series report more schedule entries than the season has weeks
  // (production showed "14 semanas" in a 13-week season), so cap it.
  const maxWeeks = Math.min(
    weekCounts.length > 0 ? Math.max(...weekCounts, 1) : 12,
    seasonWeeks,
  );

  // Current week for highlighting
  const currentWeek =
    filtered.length > 0
      ? getCurrentRaceWeek(filtered[0].season_year, filtered[0].season_quarter)
      : null;

  const SERIES_COL = isMobile ? 150 : 240;
  const WEEK_COL = isMobile ? 110 : 128;

  // Keep the current week in view: scroll so it is the second visible column.
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (currentWeek === null || !scrollRef.current) return;
    scrollRef.current.scrollLeft = Math.max(0, (currentWeek - 1) * WEEK_COL);
  }, [currentWeek, WEEK_COL, filtered.length]);

  // Category filter chips
  const categories = CATEGORY_ORDER.filter((cat) =>
    series.some((s) => s.category === cat),
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Category filter chips */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          flexWrap: "wrap",
        }}
      >
        <span
          style={{
            fontFamily: "var(--font-display)",
            fontSize: 10,
            color: T.textMuted,
            textTransform: "uppercase",
            letterSpacing: "0.12em",
          }}
        >
          {t.filterType}
        </span>
        <button
          onClick={() => setActiveCategory(null)}
          style={{
            padding: "4px 12px",
            borderRadius: 20,
            border: `1px solid ${!activeCategory ? "rgba(232,0,45,0.1)" : T.chipBorder}`,
            background: !activeCategory ? "rgba(232,0,45,0.1)" : T.chipBg,
            color: !activeCategory ? "#E8002D" : T.chipColor,
            fontSize: 12,
            fontWeight: 600,
            fontFamily: "var(--font-body)",
            cursor: "pointer",
          }}
        >
          {t.filterAll(series.length)}
        </button>
        {categories.map((cat) => {
          const accent = CATEGORY_ACCENT[cat] ?? "#3B9EFF";
          const active = activeCategory === cat;
          const count = series.filter((s) => s.category === cat).length;
          return (
            <button
              key={cat}
              onClick={() => setActiveCategory(active ? null : cat)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "4px 12px",
                borderRadius: 20,
                border: `1px solid ${active ? accent + "50" : T.chipBorder}`,
                background: active ? accent + "15" : T.chipBg,
                color: active ? accent : T.chipColor,
                fontSize: 12,
                fontWeight: 600,
                fontFamily: "var(--font-body)",
                cursor: "pointer",
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  background: active ? accent : "currentColor",
                  opacity: active ? 1 : 0.5,
                }}
              />
              {CATEGORY_STYLES[cat]?.label ?? cat} ({count})
            </button>
          );
        })}
        <span
          style={{
            fontFamily: "var(--font-display)",
            fontSize: 11,
            color: T.textFaint,
            marginLeft: "auto",
          }}
        >
          {filtered.length} {t.seriesLabel} · {maxWeeks} {t.weeksLabel}
        </span>
      </div>

      {/* Table: one row per series, one column per week. With ~150 series
          the list grows downwards (natural scroll) instead of sideways. */}
      <div
        ref={scrollRef}
        style={{
          overflow: "auto",
          maxHeight: isMobile ? "calc(100vh - 200px)" : "calc(100vh - 260px)",
          borderRadius: 14,
          border: `1px solid ${T.borderStrong}`,
          background: T.tableBg,
        }}
      >
        <table
          style={{
            borderCollapse: "separate",
            borderSpacing: 0,
            width: "100%",
            tableLayout: "fixed",
            minWidth: SERIES_COL + maxWeeks * WEEK_COL,
          }}
        >
          <colgroup>
            <col style={{ width: SERIES_COL }} />
            {Array.from({ length: maxWeeks }).map((_, wi) => (
              <col key={wi} style={{ width: WEEK_COL }} />
            ))}
          </colgroup>

          {/* Header row — weeks */}
          <thead>
            <tr>
              <th
                style={{
                  position: "sticky",
                  left: 0,
                  top: 0,
                  zIndex: 30,
                  background: T.headerBg,
                  borderRight: `1px solid ${T.borderStrong}`,
                  borderBottom: `2px solid ${T.borderStrong}`,
                  padding: "10px 12px",
                  textAlign: "left",
                }}
              >
                <span
                  style={{
                    fontFamily: "var(--font-display)",
                    fontSize: 10,
                    color: T.weekLabel,
                    textTransform: "uppercase",
                    letterSpacing: "0.1em",
                  }}
                >
                  {t.colSeries}
                </span>
              </th>
              {Array.from({ length: maxWeeks }).map((_, wi) => {
                const isActiveWeek = currentWeek === wi;
                return (
                  <th
                    key={wi}
                    data-week={wi}
                    style={{
                      position: "sticky",
                      top: 0,
                      zIndex: 20,
                      background: isActiveWeek ? T.activeHeaderBg : T.headerBg,
                      borderRight: `1px solid ${T.border}`,
                      borderBottom: `2px solid ${isActiveWeek ? "#22C55E" : T.borderStrong}`,
                      padding: "10px 6px",
                      textAlign: "center",
                    }}
                  >
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                        fontFamily: "var(--font-display)",
                        fontSize: 11,
                        fontWeight: 700,
                        color: isActiveWeek ? "#22C55E" : T.weekLabel,
                      }}
                    >
                      {isActiveWeek && (
                        <span
                          style={{
                            width: 6,
                            height: 6,
                            borderRadius: "50%",
                            background: "#22C55E",
                          }}
                        />
                      )}
                      W{wi + 1}
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody>
            {filtered.map((s, si) => {
              const accent = CATEGORY_ACCENT[s.category ?? ""] ?? "#3B9EFF";
              const isHoveredRow = hoveredRow === si;
              const newCategory =
                si === 0 || filtered[si - 1].category !== s.category;
              return (
                <Fragment key={s.series_id}>
                  {newCategory && !activeCategory && (
                    <tr>
                      <th
                        scope="rowgroup"
                        style={{
                          position: "sticky",
                          left: 0,
                          zIndex: 10,
                          padding: "10px 12px 6px",
                          background: T.tableBg,
                          borderBottom: `1px solid ${T.border}`,
                          textAlign: "left",
                        }}
                      >
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                            fontFamily: "var(--font-display)",
                            fontSize: 10,
                            fontWeight: 700,
                            letterSpacing: "0.12em",
                            textTransform: "uppercase",
                            color: accent,
                          }}
                        >
                          <span
                            style={{
                              width: 6,
                              height: 6,
                              borderRadius: "50%",
                              background: accent,
                            }}
                          />
                          {CATEGORY_STYLES[s.category ?? ""]?.label ?? s.category ?? t.catRoad}
                        </span>
                      </th>
                      <td
                        colSpan={maxWeeks}
                        style={{
                          background: T.tableBg,
                          borderBottom: `1px solid ${T.border}`,
                        }}
                      />
                    </tr>
                  )}
                  <tr
                    onMouseEnter={() => setHoveredRow(si)}
                    onMouseLeave={() => setHoveredRow(null)}
                    onClick={() => onSeriesClick(s)}
                    style={{ cursor: "pointer" }}
                  >
                    {/* Series name — sticky left */}
                    <th
                      scope="row"
                      role="button"
                      tabIndex={0}
                      aria-label={s.series_name}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onSeriesClick(s);
                        }
                      }}
                      style={{
                        position: "sticky",
                        left: 0,
                        zIndex: 10,
                        background: isHoveredRow ? T.rowHoverSolid : T.stickyBg,
                        borderRight: `1px solid ${T.borderStrong}`,
                        borderBottom: `1px solid ${T.border}`,
                        borderLeft: `3px solid ${accent}`,
                        padding: "8px 12px",
                        textAlign: "left",
                        fontWeight: "normal",
                      }}
                    >
                      <span
                        title={s.series_name}
                        style={{
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                          fontFamily: "var(--font-body)",
                          fontWeight: 700,
                          fontSize: isMobile ? 12 : 13,
                          lineHeight: 1.25,
                          color: T.text,
                        }}
                      >
                        {displaySeriesName(s.series_name)}
                      </span>
                    </th>

                    {Array.from({ length: maxWeeks }).map((_, wi) => {
                      const week = s.schedules?.[wi];
                      const isActiveWeek = currentWeek === wi;
                      const isEmpty = !week;
                      return (
                        <td
                          key={wi}
                          title={
                            isEmpty
                              ? undefined
                              : `${t.calendarWeek} ${wi + 1} · ${week?.track?.track_name ?? ""}${week?.track?.config_name ? ` (${week.track.config_name})` : ""}`
                          }
                          style={{
                            borderRight: `1px solid ${T.border}`,
                            borderBottom: `1px solid ${T.border}`,
                            padding: "7px 8px",
                            background: isActiveWeek
                              ? "rgba(34,197,94,0.08)"
                              : isHoveredRow
                                ? T.rowHover
                                : "transparent",
                            verticalAlign: "middle",
                          }}
                        >
                          {isEmpty ? (
                            <span style={{ color: T.textFaint, fontSize: 11 }}>—</span>
                          ) : (
                            <div style={{ minWidth: 0 }}>
                              <div
                                style={{
                                  fontSize: isMobile ? 11 : 12,
                                  fontWeight: isActiveWeek ? 700 : 500,
                                  color: isActiveWeek ? T.text : T.trackName,
                                  whiteSpace: "nowrap",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                }}
                              >
                                {week.track?.track_name ?? "—"}
                              </div>
                              {week.track?.config_name && (
                                <div
                                  style={{
                                    fontSize: 10,
                                    color: T.configName,
                                    marginTop: 1,
                                    whiteSpace: "nowrap",
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                  }}
                                >
                                  {week.track.config_name}
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
