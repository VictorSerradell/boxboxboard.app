"use client";
import { useState, useEffect, memo } from "react";
import {
  Heart,
  Lock,
  Check,
  Clock,
  Wrench,
  Trophy,
  GitCompare,
  CalendarClock,
  Calendar,
  Flag,
} from "lucide-react";
import type { SeriesSeason } from "../types/iracing";
import { toggleFavoriteSeries } from "../lib/iracing-client";
import { getCurrentRaceWeek } from "../lib/season-week";
import { useTheme } from "../lib/theme";
import { useT } from "../lib/i18n";
import { useIsMobile } from "../lib/useBreakpoint";
import { CATEGORY_STYLES, LICENSE_CONFIG, accentText, displaySeriesName } from "../lib/tokens";

interface SeriesCardProps {
  series: SeriesSeason;
  logoUrl?: string;
  isFavorite: boolean;
  isComparing?: boolean;
  isScheduled?: boolean;
  isEligible?: boolean;
  onFavoriteToggle: (seriesId: number, newFavs: number[]) => void;
  onClick?: () => void;
  onCompare?: () => void;
  onSchedule?: () => void;
}

function getSessionDuration(series: SeriesSeason): string {
  const td = series.race_time_descriptors;
  if (td?.[0]?.session_minutes) {
    const mins = td[0].session_minutes;
    if (mins >= 60)
      return `${Math.floor(mins / 60)}h${mins % 60 > 0 ? ` ${mins % 60}m` : ""}`;
    return `${mins}m`;
  }
  if (series.schedule_description) {
    const desc = series.schedule_description.toLowerCase();
    const hMatch = desc.match(/(\d+)\s*h(?:our)?/);
    const mMatch = desc.match(/(\d+)\s*m(?:in)?/);
    if (hMatch) {
      const h = parseInt(hMatch[1]);
      const m = mMatch ? parseInt(mMatch[1]) : 0;
      return m > 0 ? `${h}h ${m}m` : `${h}h`;
    }
    if (mMatch) return `${mMatch[1]}m`;
  }
  return "—";
}

function getNextRaceCountdown(series: SeriesSeason): string | null {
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

function formatCountdown(ms: number): string {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  if (h >= 48) return `${Math.floor(h / 24)}d`;
  if (h >= 1) return `${h}h ${m}m`;
  return `${m}m`;
}

function SeriesCard({
  series,
  logoUrl,
  isFavorite,
  isComparing,
  isScheduled,
  isEligible,
  onFavoriteToggle,
  onClick,
  onCompare,
  onSchedule,
}: SeriesCardProps) {
  const [localFav, setLocalFav] = useState(isFavorite);
  const [favAnimating, setFavAnimating] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [countdown, setCountdown] = useState<string | null>(() =>
    getNextRaceCountdown(series),
  );
  const [logoError, setLogoError] = useState(false);
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const { t } = useT();

  useEffect(() => {
    const update = () => setCountdown(getNextRaceCountdown(series));
    update();
    const id = setInterval(update, 60000);
    return () => clearInterval(id);
  }, [series]);

  const catStyle =
    CATEGORY_STYLES[series.category ?? ""] ?? CATEGORY_STYLES["Sports Car"];
  const licConfig =
    LICENSE_CONFIG[series.minLicenseLevel as keyof typeof LICENSE_CONFIG] ??
    LICENSE_CONFIG[0];
  const duration = getSessionDuration(series);
  const weekCount = series.schedules?.length ?? 0;
  const tracks = series.schedules ?? [];
  const currentWeek = getCurrentRaceWeek(
    series.season_year,
    series.season_quarter,
  );
  const accent = catStyle.accent;
  const accentInk = accentText(accent, isDark);
  const activeTrack = currentWeek !== null ? tracks[currentWeek] : null;

  const T = {
    cardBg: isDark ? "#1C1C1C" : "#FFFFFF",
    cardBorder: hovered ? accent + "60" : isDark ? "#2A2A2A" : "#E2E8F0",
    cardShadow: hovered
      ? isDark
        ? `0 20px 60px rgba(0,0,0,0.8), 0 0 0 1px ${accent}40`
        : `0 12px 32px rgba(0,0,0,0.12), 0 0 0 1px ${accent}30`
      : isDark
        ? "0 2px 12px rgba(0,0,0,0.6)"
        : "0 1px 6px rgba(0,0,0,0.06)",
    headerGrad: isDark
      ? `linear-gradient(160deg, ${accent}20 0%, #181818 100%)`
      : `linear-gradient(160deg, ${accent}10 0%, #FAFAFA 100%)`,
    seriesName: isDark ? "#FFFFFF" : "#0A0A0F",
    trackRowBg: isDark ? "#222222" : "#F8F8F8",
    trackRowBorder: isDark ? "#2A2A2A" : "#E8E8EC",
    trackName: isDark ? "#E2E8F0" : "#1E293B",
    trackConfig: isDark ? "#94A3B8" : "#475569",
    trackNameActive: isDark ? "#F8FAFC" : "#0F172A",
    trackConfigActive: isDark ? "#CBD5E1" : "#334155",
    flagColor: isDark ? "#64748B" : "#94A3B8",
    moreTracksBg: isDark ? "#262626" : "#F1F5F9",
    moreTracksBorder: isDark ? "#383838" : "#CBD5E1",
    moreTracksText: isDark ? "#F1F5F9" : "#0F172A",
    sectionBorder: isDark ? "#2A2A2A" : "#E2E8F0",
    labelColor: isDark ? "#94A3B8" : "#475569",
    statValue: isDark ? "#F8FAFC" : "#0F172A",
    footerBg: isDark ? "rgba(0,0,0,0.4)" : "rgba(0,0,0,0.02)",
    iconBtnBg: isDark ? "#141418" : "rgba(0,0,0,0.05)",
    iconBtnBorder: isDark ? "#475569" : "#CBD5E1",
    iconBtnColor: isDark ? "#CBD5E1" : "#475569",
  };

  function handleFavClick(e: React.MouseEvent) {
    e.stopPropagation();
    setFavAnimating(true);
    const newFavs = toggleFavoriteSeries(series.series_id);
    setLocalFav(!localFav);
    onFavoriteToggle(series.series_id, newFavs);
    setTimeout(() => setFavAnimating(false), 200);
  }

  const seriesTitle = series.series_name ?? series.season_name ?? "Series";

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`${seriesTitle}, ${licConfig.label} license, ${duration}`}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick?.();
        }
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={onClick}
      style={{
        background: T.cardBg,
        border: `1px solid ${T.cardBorder}`,
        borderRadius: 16,
        overflow: "hidden",
        cursor: "pointer",
        transform: hovered ? "translateY(-4px)" : "translateY(0)",
        boxShadow: T.cardShadow,
        transition:
          "transform 0.22s ease, box-shadow 0.22s ease, border-color 0.22s ease",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* ── LOGO BANNER ─────────────────────────────────────── */}
      <div
        ref={(el) => {
          if (el) el.dataset.banner = "1";
        }}
        style={{
          height: logoUrl && !logoError ? 100 : 0,
          background: isDark ? "#0D0D0D" : "#F0F0F4",
          display: logoUrl && !logoError ? "block" : "none",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 2,
            background: accent,
            zIndex: 3,
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: `radial-gradient(ellipse at 50% 60%, ${accent}12 0%, transparent 65%)`,
            zIndex: 0,
          }}
        />

        {logoUrl && (
          <img
            src={logoUrl}
            alt=""
            loading="lazy"
            onError={(e) => {
              setLogoError(true);
              let el: HTMLElement | null = e.target as HTMLElement;
              while (el && !el.dataset.banner) el = el.parentElement;
              if (el) {
                el.style.height = "0";
                el.style.display = "none";
              }
            }}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "contain",
              padding: "14px 60px 14px 14px",
              zIndex: 1,
            }}
          />
        )}

        <div
          style={{
            position: "absolute",
            top: 8,
            right: 8,
            display: "flex",
            gap: 6,
            zIndex: 4,
          }}
        >
          <div
            title={series.isOwned ? t.allContentOwned : t.missingContent}
            aria-label={series.isOwned ? t.allContentOwned : t.missingContent}
            style={{
              width: 30,
              height: 30,
              borderRadius: 8,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: series.isOwned
                ? "rgba(34,197,94,0.25)"
                : "rgba(0,0,0,0.6)",
              border: `1px solid ${series.isOwned ? "rgba(34,197,94,0.5)" : "rgba(255,255,255,0.2)"}`,
              color: series.isOwned ? "#22C55E" : "rgba(255,255,255,0.6)",
            }}
          >
            {series.isOwned ? (
              <Check size={13} strokeWidth={2.5} />
            ) : (
              <Lock size={12} strokeWidth={2} />
            )}
          </div>
          {onCompare && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onCompare();
              }}
              aria-label={isComparing ? t.removeFromCompare : t.addToCompare}
              title={isComparing ? t.removeFromCompare : t.addToCompare}
              style={{
                width: 30,
                height: 30,
                borderRadius: 8,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: isComparing
                  ? "rgba(232,0,45,0.4)"
                  : "rgba(0,0,0,0.6)",
                border: `1px solid ${isComparing ? "#E8002D" : "rgba(255,255,255,0.2)"}`,
                color: isComparing ? "#FF6080" : "rgba(255,255,255,0.8)",
              }}
            >
              <GitCompare size={12} strokeWidth={2} />
            </button>
          )}
          {onSchedule && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onSchedule();
              }}
              aria-label={isScheduled ? t.removeFromSchedule : t.addToSchedule}
              title={isScheduled ? t.removeFromSchedule : t.addToSchedule}
              style={{
                width: 30,
                height: 30,
                borderRadius: 8,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: isScheduled
                  ? "rgba(168,85,247,0.4)"
                  : "rgba(0,0,0,0.6)",
                border: `1px solid ${isScheduled ? "#A855F7" : "rgba(255,255,255,0.2)"}`,
                color: isScheduled ? "#C084FC" : "rgba(255,255,255,0.8)",
              }}
            >
              <CalendarClock size={12} strokeWidth={2} />
            </button>
          )}
          <button
            onClick={handleFavClick}
            aria-label={localFav ? t.favorites : t.favorites}
            title={localFav ? t.favorites : t.favorites}
            style={{
              width: 30,
              height: 30,
              borderRadius: 8,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: localFav ? "rgba(239,68,68,0.4)" : "rgba(0,0,0,0.6)",
              border: `1px solid ${localFav ? "#EF4444" : "rgba(255,255,255,0.2)"}`,
              color: localFav ? "#FCA5A5" : "rgba(255,255,255,0.8)",
              transform: favAnimating ? "scale(1.35)" : "scale(1)",
              transition: "transform 0.15s ease",
            }}
          >
            <Heart
              size={13}
              fill={localFav ? "currentColor" : "none"}
              strokeWidth={2}
            />
          </button>
        </div>

        <div
          style={{
            position: "absolute",
            bottom: 6,
            left: 8,
            display: "flex",
            alignItems: "center",
            gap: 5,
            zIndex: 3,
          }}
        >
          <div
            style={{
              width: 5,
              height: 5,
              borderRadius: "50%",
              background: accent,
              boxShadow: `0 0 5px ${accent}`,
            }}
          />
          <span
            style={{
              fontFamily: "var(--font-display)",
              fontSize: 9,
              fontWeight: 700,
              color: accentInk,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
            }}
          >
            {catStyle.label}
          </span>
          {currentWeek !== null && currentWeek < tracks.length && (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 2,
                padding: "1px 6px",
                borderRadius: 20,
                background: "rgba(34,197,94,0.85)",
                fontFamily: "var(--font-display)",
                fontSize: 8,
                fontWeight: 700,
                color: "#fff",
              }}
            >
              <span
                style={{
                  width: 4,
                  height: 4,
                  borderRadius: "50%",
                  background: "#fff",
                  display: "inline-block",
                }}
              />{" "}
              WK {currentWeek + 1}
            </span>
          )}
        </div>
      </div>

      {/* ── INFO HEADER ─────────────────────────────────────── */}
      <div
        style={{
          background: T.headerGrad,
          padding: "10px 14px",
          position: "relative",
          borderBottom: `1px solid ${T.sectionBorder}`,
        }}
      >
        {/* Línea de acento superior SOLO cuando NO hay logo */}
        {(!logoUrl || logoError) && (
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: 2,
              background: accent,
            }}
          />
        )}

        {/* Fila de categoría + botones SOLO cuando NO hay logo */}
        {(!logoUrl || logoError) && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 8,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <div
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  background: accent,
                  boxShadow: `0 0 6px ${accent}`,
                }}
              />
              <span
                style={{
                  fontFamily: "var(--font-display)",
                  fontSize: 10,
                  fontWeight: 700,
                  color: accentInk,
                  letterSpacing: "0.14em",
                  textTransform: "uppercase",
                }}
              >
                {catStyle.label}
              </span>
              {series.category === "Endurance" && duration !== "—" && (
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 3,
                    padding: "1px 7px",
                    borderRadius: 20,
                    background: "rgba(232,121,249,0.15)",
                    border: "1px solid rgba(232,121,249,0.35)",
                    fontFamily: "var(--font-display)",
                    fontSize: 9,
                    fontWeight: 700,
                    color: "#E879F9",
                  }}
                >
                  ⏱ {duration}
                </span>
              )}
              {currentWeek !== null && currentWeek < tracks.length && (
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 3,
                    padding: "1px 7px",
                    borderRadius: 20,
                    background: "rgba(34,197,94,0.15)",
                    border: "1px solid rgba(34,197,94,0.35)",
                    fontFamily: "var(--font-display)",
                    fontSize: 9,
                    fontWeight: 700,
                    color: "#22C55E",
                  }}
                >
                  <span
                    style={{
                      width: 4,
                      height: 4,
                      borderRadius: "50%",
                      background: "#22C55E",
                      display: "inline-block",
                    }}
                  />
                  {t.wkLive(currentWeek + 1)}
                </span>
              )}
            </div>

            <div style={{ display: "flex", gap: 4 }}>
              <div
                title={series.isOwned ? t.allContentOwned : t.missingContent}
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 7,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: series.isOwned
                    ? "rgba(34,197,94,0.18)"
                    : T.iconBtnBg,
                  border: `1px solid ${series.isOwned ? "rgba(34,197,94,0.4)" : T.iconBtnBorder}`,
                  color: series.isOwned ? "#22C55E" : T.iconBtnColor,
                }}
              >
                {series.isOwned ? (
                  <Check size={13} strokeWidth={2.5} />
                ) : (
                  <Lock size={12} strokeWidth={2} />
                )}
              </div>
              {onCompare && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onCompare();
                  }}
                  aria-label={isComparing ? t.removeFromCompare : t.addToCompare}
                  title={isComparing ? t.removeFromCompare : t.addToCompare}
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 8,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: isComparing
                      ? "rgba(232,0,45,0.18)"
                      : T.iconBtnBg,
                    border: `1px solid ${isComparing ? "rgba(232,0,45,0.5)" : T.iconBtnBorder}`,
                    color: isComparing ? "#E8002D" : T.iconBtnColor,
                  }}
                >
                  <GitCompare size={12} strokeWidth={2} />
                </button>
              )}
              {onSchedule && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onSchedule();
                  }}
                  aria-label={isScheduled ? t.removeFromSchedule : t.addToSchedule}
                  title={isScheduled ? t.removeFromSchedule : t.addToSchedule}
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 8,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: isScheduled
                      ? "rgba(168,85,247,0.25)"
                      : T.iconBtnBg,
                    border: `1px solid ${isScheduled ? "rgba(168,85,247,0.5)" : T.iconBtnBorder}`,
                    color: isScheduled ? "#A855F7" : T.iconBtnColor,
                  }}
                >
                  <CalendarClock size={12} strokeWidth={2} />
                </button>
              )}
              <button
                onClick={handleFavClick}
                aria-label={localFav ? t.favorites : t.favorites}
                title={localFav ? t.favorites : t.favorites}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 8,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: localFav ? "rgba(239,68,68,0.2)" : T.iconBtnBg,
                  border: `1px solid ${localFav ? "rgba(239,68,68,0.5)" : T.iconBtnBorder}`,
                  color: localFav ? "#EF4444" : T.iconBtnColor,
                  transform: favAnimating ? "scale(1.35)" : "scale(1)",
                  transition: "transform 0.15s ease",
                }}
              >
                <Heart
                  size={13}
                  fill={localFav ? "currentColor" : "none"}
                  strokeWidth={2}
                />
              </button>
            </div>
          </div>
        )}

        {/* Series name */}
        <h3
          style={{
            fontFamily: "var(--font-body)",
            fontSize: 14,
            fontWeight: 700,
            color: T.seriesName,
            lineHeight: 1.2,
            margin: `0 0 8px`,
            letterSpacing: "0.02em",
            textTransform: "uppercase",
          }}
        >
          {displaySeriesName(series.series_name ?? series.season_name) || "—"}
        </h3>

        {/* Badges */}
        <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
          <span
            style={{
              padding: "2px 8px",
              borderRadius: 20,
              fontSize: 11,
              fontWeight: 700,
              fontFamily: "var(--font-display)",
              background: licConfig.color + "22",
              border: `1px solid ${licConfig.color}50`,
              color: licConfig.color,
            }}
          >
            {licConfig.label}
          </span>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 3,
              padding: "2px 8px",
              borderRadius: 20,
              fontSize: 11,
              fontWeight: 700,
              fontFamily: "var(--font-display)",
              background: series.fixed_setup
                ? "rgba(232,0,45,0.10)"
                : "rgba(34,197,94,0.14)",
              border: `1px solid ${series.fixed_setup ? "rgba(232,0,45,0.35)" : "rgba(34,197,94,0.35)"}`,
              color: series.fixed_setup ? "#E8002D" : "#22C55E",
            }}
          >
            <Wrench size={9} strokeWidth={2.5} />{" "}
            {series.fixed_setup ? t.fixed : t.open}
          </span>
          {series.official && (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 3,
                padding: "2px 8px",
                borderRadius: 20,
                fontSize: 11,
                fontWeight: 700,
                fontFamily: "var(--font-display)",
                background: "rgba(234,179,8,0.14)",
                border: "1px solid rgba(234,179,8,0.38)",
                color: "#EAB308",
              }}
            >
              <Trophy size={9} strokeWidth={2.5} /> {t.official}
            </span>
          )}
        </div>
      </div>

      {/* ── TRACK ROTATION ──────────────────────────────────── */}
      <div
        style={{
          padding: "14px 18px 16px",
          flex: 1,
          borderBottom: `1px solid ${T.sectionBorder}`,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 10,
          }}
        >
          <span
            style={{
              fontFamily: "var(--font-display)",
              fontSize: 10,
              fontWeight: 600,
              color: T.labelColor,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
            }}
          >
            {t.trackRotation}
          </span>
          <span
            style={{
              fontFamily: "var(--font-display)",
              fontSize: 10,
              color: accentInk,
            }}
          >
            {t.weeksShort(weekCount)}
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
          {tracks.slice(0, 6).map((week, i) => {
            const isActive = currentWeek === i;
            return (
              <div
                key={i}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "7px 10px",
                  borderRadius: 8,
                  background: isActive ? `${accent}18` : T.trackRowBg,
                  border: `1px solid ${isActive ? accent + "50" : T.trackRowBorder}`,
                  transition: "background 0.15s",
                }}
              >
                <span
                  style={{
                    fontFamily: "var(--font-display)",
                    fontSize: 10,
                    fontWeight: 700,
                    color: accentInk,
                    minWidth: 24,
                    flexShrink: 0,
                  }}
                >
                  W{i + 1}
                </span>
                {isActive ? (
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: "50%",
                      background: "#22C55E",
                      flexShrink: 0,
                      boxShadow: "0 0 6px #22C55E",
                    }}
                  />
                ) : (
                  <Flag
                    size={11}
                    strokeWidth={1.8}
                    color={T.flagColor}
                    style={{ flexShrink: 0 }}
                  />
                )}
                <span
                  style={{
                    fontSize: 13,
                    fontWeight: isActive ? 700 : 500,
                    color: isActive ? T.trackNameActive : T.trackName,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    flex: 1,
                  }}
                  title={`${week.track.track_name}${week.track.config_name ? ` — ${week.track.config_name}` : ""}`}
                >
                  {week.track.track_name}
                  {week.track.config_name && (
                    <span
                      style={{
                        color: isActive ? T.trackConfigActive : T.trackConfig,
                        fontSize: 11,
                        marginLeft: 6,
                      }}
                    >
                      {week.track.config_name}
                    </span>
                  )}
                </span>
                {isActive && (
                  <span
                    style={{
                      fontFamily: "var(--font-display)",
                      fontSize: 9,
                      fontWeight: 700,
                      color: "#22C55E",
                      background: "rgba(34,197,94,0.15)",
                      border: "1px solid rgba(34,197,94,0.3)",
                      borderRadius: 4,
                      padding: "1px 5px",
                      flexShrink: 0,
                    }}
                  >
                    NOW
                  </span>
                )}
              </div>
            );
          })}
          {tracks.length > 6 && (
            <div
              style={{
                padding: "6px 10px",
                borderRadius: 8,
                textAlign: "center",
                background: T.moreTracksBg,
                border: `1px solid ${T.moreTracksBorder}`,
              }}
            >
              <span
                style={{
                  fontFamily: "var(--font-display)",
                  fontSize: 11,
                  color: T.moreTracksText,
                }}
              >
                {t.moreWeeks(tracks.length - 6)}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* ── STATS FOOTER ────────────────────────────────────── */}
      <div style={{ display: "flex", background: T.footerBg }}>
        {[
          {
            icon: <Clock size={12} strokeWidth={2} />,
            label: t.duration,
            value: duration,
            accent: true,
          },
          {
            icon: <Calendar size={12} strokeWidth={2} />,
            label: t.weeks,
            value: String(weekCount),
            accent: false,
          },
          countdown
            ? {
                icon: <Clock size={12} strokeWidth={2} />,
                label: t.next,
                value: countdown,
                accent: true,
              }
            : {
                icon: <Trophy size={12} strokeWidth={2} />,
                label: t.official,
                value: series.official ? t.yes : t.no,
                accent: false,
              },
        ].map((stat, i) => (
          <div
            key={i}
            style={{
              flex: 1,
              padding: "11px 14px",
              borderRight: i < 2 ? `1px solid ${T.sectionBorder}` : "none",
              display: "flex",
              flexDirection: "column",
              gap: 3,
            }}
          >
            <span
              style={{
                display: "flex",
                alignItems: "center",
                gap: 5,
                fontFamily: "var(--font-display)",
                fontSize: 10,
                textTransform: "uppercase",
                letterSpacing: "0.1em",
                color: T.labelColor,
              }}
            >
              {stat.icon} {stat.label}
            </span>
            <span
              style={{
                fontFamily: "var(--font-display)",
                fontSize: 15,
                fontWeight: 700,
                color: stat.accent ? accent : T.statValue,
              }}
            >
              {stat.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default memo(SeriesCard);
