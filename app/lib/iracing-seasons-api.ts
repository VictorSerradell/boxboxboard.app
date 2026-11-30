// /app/lib/iracing-seasons-api.ts
// Server-only: fetches iRacing's series/seasons list (shared by the
// series-seasons and current-season routes). The payload is the same for every
// member, so it is cached in memory for a few minutes.

import type { NextRequest } from "next/server";
import { getValidToken } from "./iracing-token";

const BASE = "https://members-ng.iracing.com/data";
const CACHE_MS = 10 * 60 * 1000;

let cache: { at: number; data: any[] } | null = null;

export async function fetchSeriesSeasonsFromAPI(
  token: string,
  onStatus?: (status: number) => void,
): Promise<any[] | null> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.data;
  try {
    const res = await fetch(`${BASE}/series/seasons?include_series=true`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "User-Agent": "BoxBoxBoard/1.0",
      },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      console.error("[series-seasons] iRacing status:", res.status);
      onStatus?.(res.status);
      return null;
    }

    const raw = await res.json();
    let arr: any[];
    if (!raw?.link) {
      arr = Array.isArray(raw) ? raw : (raw?.seasons ?? []);
    } else {
      const s3 = await fetch(raw.link, { signal: AbortSignal.timeout(20000) });
      if (!s3.ok) {
        console.error("[series-seasons] S3 status:", s3.status);
        return null;
      }
      const data = await s3.json();
      arr = Array.isArray(data) ? data : (data?.seasons ?? []);
    }
    if (!arr.length) return null;
    cache = { at: Date.now(), data: arr };
    return arr;
  } catch (e: any) {
    console.error("[series-seasons] fetch error:", e.message);
    return null;
  }
}

/**
 * Series/seasons for the member making this request. If iRacing rejects the
 * access token (it can expire while its cookie is still there), refreshes it
 * once and retries, instead of silently falling back to the demo series.
 * `cookies` must be set on the response so the browser keeps the new token.
 */
export async function getSeriesSeasonsForRequest(
  request: NextRequest,
): Promise<{ data: any[] | null; cookies: string[] }> {
  const first = await getValidToken(request);
  if (!first.token) return { data: null, cookies: first.cookies };

  let unauthorized = false;
  const data = await fetchSeriesSeasonsFromAPI(first.token, (status) => {
    unauthorized = status === 401 || status === 403;
  });
  if (data || !unauthorized || first.cookies.length) {
    return { data, cookies: first.cookies };
  }

  const retry = await getValidToken(request, { forceRefresh: true });
  if (!retry.token) return { data: null, cookies: [] };
  return {
    data: await fetchSeriesSeasonsFromAPI(retry.token),
    cookies: retry.cookies,
  };
}
