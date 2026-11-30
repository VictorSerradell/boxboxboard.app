// /app/api/iracing/current-season/route.ts
// Current iRacing season and race week. Uses the iRacing API when the user has
// a session, otherwise the fallback rule in lib/iracing-season.

import { NextRequest, NextResponse } from "next/server";
import { getValidToken } from "../../../lib/iracing-token";
import { fetchSeriesSeasonsFromAPI } from "../../../lib/iracing-seasons-api";
import {
  deriveCurrentSeason,
  getCurrentSeasonByRule,
} from "../../../lib/iracing-season";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const headers: Record<string, string> = { "Cache-Control": "no-store" };

  const { token, setCookieHeader } = await getValidToken(request);
  if (setCookieHeader) headers["Set-Cookie"] = setCookieHeader;

  if (token) {
    const seasons = await fetchSeriesSeasonsFromAPI(token);
    const fromApi = seasons ? deriveCurrentSeason(seasons) : null;
    if (fromApi) return NextResponse.json(fromApi, { headers });
  }

  return NextResponse.json(getCurrentSeasonByRule(), { headers });
}
