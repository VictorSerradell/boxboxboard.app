// /app/lib/iracing-token.ts
import { NextRequest } from 'next/server';
import { createHash } from 'crypto';

const OAUTH_TOKEN_URL = 'https://oauth.iracing.com/oauth2/token';
// Fallbacks when iRacing does not say how long a token lives
const DEFAULT_ACCESS_MAX_AGE  = 600;      // 10 min
const DEFAULT_REFRESH_MAX_AGE = 60 * 60;  // 1h

function maskSecret(secret: string, clientId: string): string {
  return createHash('sha256')
    .update(`${secret}${clientId.trim().toLowerCase()}`)
    .digest('base64');
}

type TokenResult = {
  token: string | null;
  /** Access-token cookie only (kept for existing callers). */
  setCookieHeader?: string;
  /** Every cookie to persist: access token and, when iRacing rotates it, the refresh token. */
  cookies: string[];
};

function cookie(name: string, value: string, maxAge: number): string {
  return [
    `${name}=${value}`,
    `Path=/`,
    `HttpOnly`,
    `Secure`,
    `SameSite=Lax`,
    `Max-Age=${maxAge}`,
    `Domain=.boxboxboard.app`,
  ].join('; ');
}

/**
 * Trades a refresh token for a new access token.
 * The access-token cookie lives exactly as long as the token itself
 * (expires_in), so the browser never keeps sending an expired token.
 */
// Several routes can ask for a refresh at the same moment (the page loads
// current-season and series-seasons together). Share one refresh per refresh
// token, so a rotating refresh token is not spent twice.
const inFlight = new Map<string, Promise<TokenResult>>();

export function refreshIracingToken(refreshToken: string): Promise<TokenResult> {
  const pending = inFlight.get(refreshToken);
  if (pending) return pending;
  const p = doRefresh(refreshToken);
  inFlight.set(refreshToken, p);
  // Keep the result briefly for requests that arrive right after it.
  p.finally(() => setTimeout(() => inFlight.delete(refreshToken), 30_000));
  return p;
}

async function doRefresh(refreshToken: string): Promise<TokenResult> {
  const clientId     = process.env.IRACING_CLIENT_ID;
  const clientSecret = process.env.IRACING_CLIENT_SECRET;
  if (!clientId || !clientSecret) return { token: null, cookies: [] };

  try {
    const res = await fetch(OAUTH_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type:    'refresh_token',
        client_id:     clientId,
        client_secret: maskSecret(clientSecret, clientId),
        refresh_token: refreshToken,
      }).toString(),
    });

    if (!res.ok) {
      console.error('[token-refresh] failed:', res.status);
      return { token: null, cookies: [] };
    }

    const data = await res.json();
    const newToken = data.access_token ?? null;
    if (!newToken) return { token: null, cookies: [] };

    console.log('[token-refresh] success');

    const accessCookie = cookie(
      'iracing_access_token',
      newToken,
      Math.max(60, Number(data.expires_in) || DEFAULT_ACCESS_MAX_AGE),
    );
    const cookies = [accessCookie];
    // iRacing may rotate the refresh token: keep the new one, or the next refresh fails.
    if (data.refresh_token) {
      cookies.push(
        cookie(
          'iracing_refresh_token',
          data.refresh_token,
          Number(data.refresh_token_expires_in) || DEFAULT_REFRESH_MAX_AGE,
        ),
      );
    }
    return { token: newToken, setCookieHeader: accessCookie, cookies };
  } catch (e: any) {
    console.error('[token-refresh] error:', e.message);
    return { token: null, cookies: [] };
  }
}

/**
 * Returns the access token from the cookie, refreshing it when it is missing
 * (or when forceRefresh is set, e.g. after iRacing answered 401).
 * Callers must persist `cookies` on their response.
 */
export async function getValidToken(
  request: NextRequest,
  opts: { forceRefresh?: boolean } = {},
): Promise<TokenResult> {
  const accessToken  = request.cookies.get('iracing_access_token')?.value;
  const refreshToken = request.cookies.get('iracing_refresh_token')?.value;

  if (accessToken && !opts.forceRefresh) return { token: accessToken, cookies: [] };
  if (!refreshToken) return { token: null, cookies: [] };

  return refreshIracingToken(refreshToken);
}
