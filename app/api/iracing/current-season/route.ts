// /app/api/iracing/current-season/route.ts
// Current iRacing season and race week. Uses the iRacing API when the user has
// a session, otherwise the fallback rule in lib/iracing-season.

import { NextRequest, NextResponse } from "next/server";
import { getSeriesSeasonsForRequest } from "../../../lib/iracing-seasons-api";
import {
  deriveCurrentSeason,
  getCurrentSeasonByRule,
} from "../../../lib/iracing-season";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { data: seasons, cookies } = await getSeriesSeasonsForRequest(request);
  const fromApi = seasons ? deriveCurrentSeason(seasons) : null;

  const res = NextResponse.json(fromApi ?? getCurrentSeasonByRule(), {
    headers: { "Cache-Control": "no-store" },
  });
  cookies.forEach((c) => res.headers.append("Set-Cookie", c));
  return res;
}
