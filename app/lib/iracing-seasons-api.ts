// /app/lib/iracing-seasons-api.ts
// Server-only: fetches iRacing's series/seasons list (shared by the
// series-seasons and current-season routes). The payload is the same for every
// member, so it is cached in memory for a few minutes.

const BASE = "https://members-ng.iracing.com/data";
const CACHE_MS = 10 * 60 * 1000;

let cache: { at: number; data: any[] } | null = null;

export async function fetchSeriesSeasonsFromAPI(
  token: string,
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
