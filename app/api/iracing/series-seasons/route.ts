// /app/api/iracing/series-seasons/route.ts

import { NextRequest, NextResponse } from "next/server";
import { getDemoSeries } from "../../../lib/iracing-client";
import { getSeriesSeasonsForRequest } from "../../../lib/iracing-seasons-api";
import { getSeasonByRule } from "../../../lib/iracing-season";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const qs = request.nextUrl.searchParams;
  const fallback = getSeasonByRule();
  const year = Number(qs.get("season_year") ?? fallback.season_year);
  const quarter = Number(qs.get("season_quarter") ?? fallback.season_quarter);

  // Real data when the member has a session (refreshing an expired token once)
  const { data: series, cookies } = await getSeriesSeasonsForRequest(request);
  if (series) {
    console.log(`[series-seasons] fetched ${series.length} series`);
    logDebug(series);
    const res = NextResponse.json(series, {
      headers: { "Cache-Control": "private, max-age=900" },
    });
    cookies.forEach((c) => res.headers.append("Set-Cookie", c));
    return res;
  }

  // Fallback: demo series (no session, or iRacing unavailable). Never cache
  // it, so the real list shows as soon as the session works again.
  console.log("[series-seasons] fallback to demo series");
  const res = NextResponse.json(getDemoSeries(year, quarter), {
    headers: { "Cache-Control": "no-store" },
  });
  cookies.forEach((c) => res.headers.append("Set-Cookie", c));
  return res;
}

function logDebug(series: any[]) {
  const noRtd = series.filter(
    (x: any) => !x.race_time_descriptors?.length,
  ).length;
  console.log(
    `[rtd] ${noRtd}/${series.length} series have empty race_time_descriptors`,
  );
  const withOpDur = series.filter((s: any) => s.op_duration > 0).slice(0, 5);
  console.log(
    "[op_duration] sample:",
    withOpDur.map((s: any) => `${s.season_name}=${s.op_duration}`).join(", "),
  );
  const withSchedDesc = series
    .filter((s: any) => s.schedule_description)
    .slice(0, 3);
  console.log(
    "[schedule_description] sample:",
    withSchedDesc.map((s: any) => `"${s.schedule_description}"`).join(", "),
  );
  const withSchedules = series.find((s: any) => s.schedules?.length > 0);
  if (withSchedules) {
    console.log(
      "[schedule-keys]:",
      Object.keys(withSchedules.schedules[0]).join(", "),
    );
    console.log(
      "[schedule-sample]:",
      JSON.stringify(withSchedules.schedules[0]).slice(0, 300),
    );
  }
  const dcSeries = series.filter((s: any) => s.driver_changes === true);
  console.log(
    `[driver_changes] ${dcSeries.length} series with driver_changes=true:`,
    dcSeries
      .map((s: any) => s.series_name ?? s.season_name)
      .slice(0, 10)
      .join(", "),
  );
  if (series.length > 0)
    console.log("[series-fields] keys:", Object.keys(series[0]).join(", "));
  const enduranceLike = series.filter((s: any) => {
    const n = (s.series_name ?? s.season_name ?? "").toLowerCase();
    return (
      n.includes("endurance") ||
      n.includes("imsa") ||
      n.includes("24h") ||
      n.includes("ires")
    );
  });
  console.log(
    `[endurance] ${enduranceLike.length} endurance-like series by name:`,
    enduranceLike.map((s: any) => s.series_name ?? s.season_name).join(", "),
  );
}
