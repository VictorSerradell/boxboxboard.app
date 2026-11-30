"use client";
// /app/components/FiltersBar.tsx

import { useState, useEffect, memo } from "react";
import {
  Heart,
  Shield,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
  ChevronDown,
} from "lucide-react";
import type {
  FilterState,
  CarCategory,
  LicenseLevel,
  SessionType,
} from "../types/iracing";
import { useTheme } from "../lib/theme";
import { useT } from "../lib/i18n";
import { useIsMobile } from "../lib/useBreakpoint";
import { CATEGORY_ACCENT } from "../lib/tokens";

interface FiltersBarProps {
  filters: FilterState;
  onChange: (newFilters: FilterState) => void;
  autoLicense?: LicenseLevel | null; // detected from connected account
}

const CATEGORIES: { label: string; value: CarCategory }[] = [
  { label: "Sports Car", value: "Sports Car" },
  { label: "Formula", value: "Formula Car" },
  { label: "Oval", value: "Oval" },
  { label: "Dirt Oval", value: "Dirt Oval" },
  { label: "Dirt Road", value: "Dirt Road" },
  { label: "Endurance", value: "Endurance" },
];

const LICENSES: { label: string; value: LicenseLevel; color: string }[] = [
  { label: "Rookie", value: 0, color: "#FF4444" },
  { label: "D", value: 1, color: "#F97316" },
  { label: "C", value: 2, color: "#EAB308" },
  { label: "B", value: 3, color: "#22C55E" },
  { label: "A", value: 4, color: "#3B9EFF" },
];

const STATUSES: {
  labelKey: "fixed" | "open" | "ranked" | "unranked";
  value: SessionType;
  color: string;
}[] = [
  // Setup/status carry no colour of their own: selected chips use the
  // neutral "selected" style so colours stay reserved for category/licence.
  { labelKey: "fixed", value: "FIXED", color: "#94A3B8" },
  { labelKey: "open", value: "OPEN", color: "#94A3B8" },
  { labelKey: "ranked", value: "RANKED", color: "#94A3B8" },
  { labelKey: "unranked", value: "UNRANKED", color: "#94A3B8" },
];

function FiltersBar({
  filters,
  onChange,
  autoLicense,
}: FiltersBarProps) {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const { t } = useT();
  const isMobile = useIsMobile();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    if (drawerOpen) {
      document.body.style.overflow = "hidden";
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") setDrawerOpen(false);
      };
      window.addEventListener("keydown", handleKeyDown);
      return () => {
        document.body.style.overflow = "";
        window.removeEventListener("keydown", handleKeyDown);
      };
    }
  }, [drawerOpen]);

  // Guard after hooks — filters can arrive undefined during SSR hydration
  const safeFilters = filters ?? {
    categories: [],
    licenses: [],
    statuses: [],
    favoritesOnly: false,
    ownedOnly: false,
    searchQuery: "",
    myLicense: null,
  };

  // If account is connected, auto-license overrides manual
  const effectiveLicense =
    autoLicense !== undefined ? autoLicense : (safeFilters.myLicense ?? null);

  const T = {
    barBg: isDark ? "rgba(8,8,8,0.97)" : "rgba(255,255,255,0.97)",
    barBorder: isDark ? "#2A2A2A" : "#E2E8F0",
    divider: isDark ? "#2A2A2A" : "#E2E8F0",
    groupLabel: isDark ? "#CBD5E1" : "#334155",
    chipDefault: isDark
      ? { color: "#CBD5E1", border: "#334155", bg: "transparent" }
      : { color: "#334155", border: "#CBD5E1", bg: "transparent" },
    chipHover: isDark
      ? { color: "#F8FAFC", border: "#475569", bg: "#1C1C1C" }
      : { color: "#0F172A", border: "#94A3B8", bg: "rgba(0,0,0,0.04)" },
    searchBg: isDark ? "#1C1C1C" : "#FFFFFF",
    searchBorder: isDark ? "#334155" : "#CBD5E1",
    searchText: isDark ? "#F8FAFC" : "#0F172A",
    searchPlaceholder: isDark ? "#94A3B8" : "#64748B",
    resetColor: isDark ? "#CBD5E1" : "#334155",
  };

  function toggleCategory(cat: CarCategory) {
    const cats = safeFilters.categories.includes(cat)
      ? safeFilters.categories.filter((c) => c !== cat)
      : [...safeFilters.categories, cat];
    onChange({ ...filters, categories: cats });
  }

  function toggleLicense(lic: LicenseLevel) {
    const lics = safeFilters.licenses.includes(lic)
      ? safeFilters.licenses.filter((l) => l !== lic)
      : [...safeFilters.licenses, lic];
    onChange({ ...filters, licenses: lics });
  }

  function toggleStatus(s: SessionType) {
    const stats = safeFilters.statuses.includes(s)
      ? safeFilters.statuses.filter((x) => x !== s)
      : [...safeFilters.statuses, s];
    onChange({ ...filters, statuses: stats });
  }

  function reset() {
    onChange({
      categories: [],
      licenses: [],
      statuses: [],
      favoritesOnly: false,
      ownedOnly: false,
      searchQuery: "",
      myLicense: null,
    });
  }

  const hasActiveFilters =
    safeFilters.categories.length > 0 ||
    safeFilters.licenses.length > 0 ||
    safeFilters.statuses.length > 0 ||
    safeFilters.favoritesOnly ||
    safeFilters.ownedOnly ||
    safeFilters.searchQuery.length > 0 ||
    (safeFilters.myLicense ?? null) !== null;

  // Chip helper
  function chip({
    label,
    active,
    color,
    onClick,
    children,
  }: {
    label?: string;
    active: boolean;
    color?: string;
    onClick: () => void;
    children?: React.ReactNode;
  }) {
    const c = T.chipDefault;
    return (
      <button
        onClick={onClick}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          padding: "5px 12px",
          borderRadius: 20,
          border: `1px solid ${active ? (color ?? "#E8002D") + "50" : c.border}`,
          background: active ? (color ?? "#E8002D") + "15" : c.bg,
          color: active ? (color ?? "#E8002D") : c.color,
          fontSize: 13,
          fontWeight: 600,
          fontFamily: "var(--font-body)",
          cursor: "pointer",
          whiteSpace: "nowrap",
          transition: "all 0.15s ease",
        }}
        onMouseEnter={(e) => {
          if (!active) {
            const el = e.currentTarget as HTMLElement;
            el.style.color = T.chipHover.color;
            el.style.borderColor = T.chipHover.border;
            el.style.background = T.chipHover.bg;
          }
        }}
        onMouseLeave={(e) => {
          if (!active) {
            const el = e.currentTarget as HTMLElement;
            el.style.color = c.color;
            el.style.borderColor = c.border;
            el.style.background = c.bg;
          }
        }}
      >
        {children}
        {label}
      </button>
    );
  }

  const rowStyle: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  };

  // Main row: category chips (the filter people use most)
  const categoryChips = (
    <div style={rowStyle}>
      {/* Type */}
      <span
        style={{
          fontFamily: "var(--font-display)",
          fontSize: 10,
          color: T.groupLabel,
          textTransform: "uppercase",
          letterSpacing: "0.12em",
          whiteSpace: "nowrap",
        }}
      >{`${t.filterType}`}</span>
      {CATEGORIES.map((cat) => (
        <div key={cat.value}>
          {chip({
            label: cat.label,
            active: safeFilters.categories.includes(cat.value),
            color: CATEGORY_ACCENT[cat.value],
            onClick: () => toggleCategory(cat.value),
            children: (
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: "50%",
                  background: CATEGORY_ACCENT[cat.value] ?? "currentColor",
                  flexShrink: 0,
                }}
              />
            ),
          })}
        </div>
      ))}

    </div>
  );

  // Secondary filters: licence, setup/status, favourites, owned, my licence.
  // Desktop shows them in a collapsible row behind "More filters".
  const secondaryFilters = (
    <div style={rowStyle}>
      {/* License */}
      <span
        style={{
          fontFamily: "var(--font-display)",
          fontSize: 10,
          color: T.groupLabel,
          textTransform: "uppercase",
          letterSpacing: "0.12em",
          whiteSpace: "nowrap",
        }}
      >{`${t.filterLicense}`}</span>
      {LICENSES.map((lic) => (
        <div key={lic.value}>
          {chip({
            label: lic.label,
            active: safeFilters.licenses.includes(lic.value),
            color: lic.color,
            onClick: () => toggleLicense(lic.value),
          })}
        </div>
      ))}

      <div
        style={{
          width: 1,
          height: 22,
          background: T.divider,
          flexShrink: 0,
          margin: "0 2px",
        }}
      />

      {/* Status */}
      <span
        style={{
          fontFamily: "var(--font-display)",
          fontSize: 10,
          color: T.groupLabel,
          textTransform: "uppercase",
          letterSpacing: "0.12em",
          whiteSpace: "nowrap",
        }}
      >{`${t.filterStatus}`}</span>
      {STATUSES.map((s) => (
        <div key={s.value}>
          {chip({
            label: t[s.labelKey],
            active: safeFilters.statuses.includes(s.value),
            color: s.color,
            onClick: () => toggleStatus(s.value),
          })}
        </div>
      ))}

      <div
        style={{
          width: 1,
          height: 22,
          background: T.divider,
          flexShrink: 0,
          margin: "0 2px",
        }}
      />

      {chip({
        label: t.filterFavorites,
        active: safeFilters.favoritesOnly,
        color: "#EF4444",
        onClick: () =>
          onChange({ ...filters, favoritesOnly: !safeFilters.favoritesOnly }),
        children: (
          <Heart
            size={12}
            fill={safeFilters.favoritesOnly ? "currentColor" : "none"}
          />
        ),
      })}
      {chip({
        label: t.filterOwned,
        active: safeFilters.ownedOnly,
        color: "#F97316",
        onClick: () =>
          onChange({ ...filters, ownedOnly: !safeFilters.ownedOnly }),
        children: (
          <Shield
            size={12}
            fill={safeFilters.ownedOnly ? "currentColor" : "none"}
          />
        ),
      })}


      {/* My License selector */}
      {autoLicense === undefined && (
        <>
          <div
            style={{
              width: 1,
              height: 22,
              background: T.divider,
              flexShrink: 0,
              margin: "0 2px",
            }}
          />
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              flexWrap: "nowrap",
            }}
          >
            <span
              style={{
                fontFamily: "var(--font-display)",
                fontSize: 10,
                color: T.groupLabel,
                textTransform: "uppercase",
                letterSpacing: "0.12em",
                whiteSpace: "nowrap",
              }}
            >
              {t.myLicenseLabel}
            </span>
            {LICENSES.map((lic) => {
              const active = safeFilters.myLicense === lic.value;
              return (
                <button
                  key={lic.value}
                  onClick={() =>
                    onChange({
                      ...filters,
                      myLicense: active ? null : lic.value,
                    })
                  }
                  title={t.myLicenseTooltip}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                    padding: "4px 10px",
                    borderRadius: 20,
                    border: `1px solid ${active ? lic.color + "60" : T.chipDefault.border}`,
                    background: active ? lic.color + "18" : "transparent",
                    color: active ? lic.color : T.chipDefault.color,
                    fontSize: 12,
                    fontWeight: 700,
                    fontFamily: "var(--font-display)",
                    cursor: "pointer",
                    transition: "all 0.15s",
                    flexShrink: 0,
                  }}
                >
                  {active && (
                    <span
                      style={{
                        width: 5,
                        height: 5,
                        borderRadius: "50%",
                        background: lic.color,
                      }}
                    />
                  )}
                  {lic.label}
                </button>
              );
            })}
          </div>
        </>
      )}
      {autoLicense !== undefined &&
        autoLicense !== null &&
        (() => {
          const lic = LICENSES.find((l) => l.value === autoLicense);
          if (!lic) return null;
          return (
            <>
              <div
                style={{
                  width: 1,
                  height: 22,
                  background: T.divider,
                  flexShrink: 0,
                  margin: "0 2px",
                }}
              />
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  padding: "4px 10px",
                  borderRadius: 20,
                  border: `1px solid ${lic.color}50`,
                  background: lic.color + "15",
                  fontFamily: "var(--font-display)",
                  fontSize: 11,
                  fontWeight: 700,
                  color: lic.color,
                }}
              >
                <span
                  style={{
                    width: 5,
                    height: 5,
                    borderRadius: "50%",
                    background: lic.color,
                  }}
                />
                {t.myLicenseLabel}: {lic.label}
              </span>
            </>
          );
        })()}

    </div>
  );

  const resetButton = (
    <>
      {hasActiveFilters && (
        <button
          onClick={reset}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
            padding: "5px 12px",
            borderRadius: 20,
            border: "1px solid transparent",
            background: "transparent",
            color: T.resetColor,
            fontSize: 13,
            fontWeight: 600,
            fontFamily: "var(--font-body)",
            cursor: "pointer",
          }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLElement).style.color = "#EF4444";
            (e.currentTarget as HTMLElement).style.borderColor =
              "rgba(239,68,68,0.25)";
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLElement).style.color = T.resetColor;
            (e.currentTarget as HTMLElement).style.borderColor = "transparent";
          }}
        >
          <RotateCcw size={11} /> {t.filterReset}
        </button>
      )}
    </>
  );

  const secondaryCount =
    safeFilters.licenses.length +
    safeFilters.statuses.length +
    (safeFilters.favoritesOnly ? 1 : 0) +
    (safeFilters.ownedOnly ? 1 : 0) +
    (autoLicense === undefined && safeFilters.myLicense !== null ? 1 : 0);

  const searchBox = (
    <>
      {/* Search — desktop only inline */}
      {!isMobile && (
        <div style={{ position: "relative", flexShrink: 0 }}>
          <Search
            size={13}
            style={{
              position: "absolute",
              left: 10,
              top: "50%",
              transform: "translateY(-50%)",
              color: T.searchPlaceholder,
              pointerEvents: "none",
            }}
          />
          <input
            type="text"
            placeholder={t.searchPlaceholder}
            aria-label={t.searchPlaceholder}
            value={safeFilters.searchQuery}
            onChange={(e) =>
              onChange({ ...filters, searchQuery: e.target.value })
            }
            style={{
              background: T.searchBg,
              border: `1px solid ${T.searchBorder}`,
              borderRadius: 10,
              fontSize: 13,
              color: T.searchText,
              paddingLeft: 32,
              paddingRight: 16,
              paddingTop: 7,
              paddingBottom: 7,
              width: 200,
              outline: "none",
              transition: "all 0.15s",
              fontFamily: "var(--font-body)",
            }}
            onFocus={(e) => {
              e.currentTarget.style.width = "256px";
              e.currentTarget.style.borderColor = "rgba(232,0,45,0.1)";
            }}
            onBlur={(e) => {
              e.currentTarget.style.width = "200px";
              e.currentTarget.style.borderColor = T.searchBorder;
            }}
          />
        </div>
      )}
    </>
  );

  // ── Mobile: compact bar + drawer ─────────────────────────────
  if (isMobile) {
    const activeCount =
      safeFilters.categories.length +
      safeFilters.licenses.length +
      safeFilters.statuses.length +
      (safeFilters.favoritesOnly ? 1 : 0) +
      (safeFilters.ownedOnly ? 1 : 0) +
      (safeFilters.myLicense !== null ? 1 : 0);
    return (
      <>
        {/* Compact mobile bar: search + filter button */}
        <div
          style={{
            position: "relative",
            zIndex: 1,
            background: T.barBg,
            backdropFilter: "blur(20px)",
            borderBottom: `1px solid ${T.barBorder}`,
            padding: "8px 12px",
            display: "flex",
            gap: 8,
          }}
        >
          <div style={{ position: "relative", flex: 1 }}>
            <Search
              size={13}
              style={{
                position: "absolute",
                left: 10,
                top: "50%",
                transform: "translateY(-50%)",
                color: T.searchPlaceholder,
                pointerEvents: "none",
              }}
            />
            <input
              type="text"
              placeholder={t.searchPlaceholder}
              aria-label={t.searchPlaceholder}
              value={safeFilters.searchQuery}
              onChange={(e) =>
                onChange({ ...filters, searchQuery: e.target.value })
              }
              style={{
                width: "100%",
                background: T.searchBg,
                border: `1px solid ${T.searchBorder}`,
                borderRadius: 10,
                fontSize: 13,
                color: T.searchText,
                paddingLeft: 32,
                paddingRight: 12,
                paddingTop: 8,
                paddingBottom: 8,
                outline: "none",
                fontFamily: "var(--font-body)",
                boxSizing: "border-box",
              }}
            />
          </div>
          <button
            onClick={() => setDrawerOpen(true)}
            aria-label={t.filtersTitle}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              minHeight: 44,
              minWidth: 44,
              gap: 6,
              padding: "8px 14px",
              borderRadius: 10,
              border: `1px solid ${activeCount > 0 ? "rgba(232,0,45,0.1)" : T.barBorder}`,
              background: activeCount > 0 ? "rgba(232,0,45,0.1)" : T.searchBg,
              color: activeCount > 0 ? "var(--accent)" : T.groupLabel,
              fontFamily: "var(--font-body)",
              fontWeight: 600,
              fontSize: 13,
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            <SlidersHorizontal size={14} />
            {activeCount > 0 && (
              <span
                style={{
                  background: "var(--accent)",
                  color: "white",
                  borderRadius: "50%",
                  width: 16,
                  height: 16,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 10,
                  fontWeight: 800,
                }}
              >
                {activeCount}
              </span>
            )}
          </button>
        </div>

        {/* Drawer overlay */}
        {drawerOpen && (
          <>
            <div
              onClick={() => setDrawerOpen(false)}
              style={{
                position: "fixed",
                inset: 0,
                zIndex: 150,
                background: "rgba(0,0,0,0.5)",
                backdropFilter: "blur(4px)",
              }}
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-label={t.filtersTitle}
              style={{
                position: "fixed",
                bottom: 0,
                left: 0,
                right: 0,
                zIndex: 151,
                background: T.barBg,
                borderTop: `2px solid rgba(232,0,45,0.1)`,
                borderRadius: "16px 16px 0 0",
                padding: "20px 16px 32px",
                maxHeight: "80vh",
                overflowY: "auto",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: 16,
                }}
              >
                <span
                  style={{
                    fontFamily: "var(--font-body)",
                    fontWeight: 800,
                    fontSize: 16,
                    color: "var(--text-primary)",
                  }}
                >
                  {t.filtersTitle}
                </span>
                <button
                  onClick={() => setDrawerOpen(false)}
                  aria-label={t.close}
                  style={{
                    minWidth: 44,
                    minHeight: 44,
                    borderRadius: 10,
                    border: `1px solid ${T.barBorder}`,
                    background: T.searchBg,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: T.groupLabel,
                  }}
                >
                  <X size={18} />
                </button>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {categoryChips}
                {secondaryFilters}
                {resetButton}
              </div>
            </div>
          </>
        )}
      </>
    );
  }

  // ── Desktop: sticky bar ───────────────────────────────────────
  return (
    <div
      style={{
        position: "relative",
        zIndex: 1,
        background: T.barBg,
        backdropFilter: "blur(20px)",
        borderBottom: `1px solid ${T.barBorder}`,
        padding: "8px 24px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        {searchBox}
        <div style={{ flex: 1, minWidth: 0 }}>{categoryChips}</div>
        {resetButton}
        <button
          onClick={() => setMoreOpen((v) => !v)}
          aria-expanded={moreOpen}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 7,
            padding: "7px 14px",
            borderRadius: 10,
            border: `1px solid ${moreOpen || secondaryCount > 0 ? "rgba(232,0,45,0.45)" : T.searchBorder}`,
            background: moreOpen ? "rgba(232,0,45,0.08)" : "transparent",
            color: moreOpen || secondaryCount > 0 ? "var(--accent)" : T.groupLabel,
            fontFamily: "var(--font-body)",
            fontWeight: 700,
            fontSize: 13,
            cursor: "pointer",
            whiteSpace: "nowrap",
            flexShrink: 0,
          }}
        >
          <SlidersHorizontal size={14} />
          {t.moreFilters}
          {secondaryCount > 0 && (
            <span
              style={{
                minWidth: 18,
                height: 18,
                padding: "0 5px",
                borderRadius: 9,
                background: "var(--accent)",
                color: "#fff",
                fontSize: 11,
                fontWeight: 800,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {secondaryCount}
            </span>
          )}
          <ChevronDown
            size={14}
            style={{
              transform: moreOpen ? "rotate(180deg)" : "none",
              transition: "transform 0.15s",
            }}
          />
        </button>
      </div>
      {moreOpen && (
        <div
          style={{
            marginTop: 8,
            paddingTop: 8,
            borderTop: `1px solid ${T.divider}`,
          }}
        >
          {secondaryFilters}
        </div>
      )}
    </div>
  );
}

export default memo(FiltersBar);
