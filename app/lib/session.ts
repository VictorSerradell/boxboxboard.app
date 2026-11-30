// /app/lib/session.ts
//
// The iracing_cust_id cookie decides whose favourites and schedule the
// /api/user/* routes read and write, so it must not be forgeable. It holds
// "<custId>.<hmac>", signed with a server-only key. A plain number (the old
// format) or a bad signature is rejected, so the user just logs in again.

import { createHash, createHmac, timingSafeEqual } from "crypto";
import type { NextRequest } from "next/server";

export const CUST_ID_COOKIE = "iracing_cust_id";

// COOKIE_SECRET if set; otherwise a key derived from the iRacing client
// secret, which every deployment already has.
function signingKey(): Buffer | null {
  const explicit = process.env.COOKIE_SECRET;
  if (explicit) return Buffer.from(explicit);
  const clientSecret = process.env.IRACING_CLIENT_SECRET;
  if (!clientSecret) return null;
  return createHash("sha256")
    .update(`boxboxboard-session:${clientSecret}`)
    .digest();
}

function sign(value: string, key: Buffer): string {
  return createHmac("sha256", key).update(value).digest("base64url");
}

/** Cookie value for a cust_id, or null if no signing key is configured. */
export function signCustId(custId: number): string | null {
  const key = signingKey();
  if (!key) return null;
  const value = String(custId);
  return `${value}.${sign(value, key)}`;
}

/** The cust_id from a valid signed cookie, or null. */
export function verifyCustId(cookieValue: string | undefined): number | null {
  if (!cookieValue) return null;
  const key = signingKey();
  if (!key) return null;

  const dot = cookieValue.lastIndexOf(".");
  if (dot <= 0) return null;
  const value = cookieValue.slice(0, dot);
  const given = Buffer.from(cookieValue.slice(dot + 1));
  const expected = Buffer.from(sign(value, key));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return null;
  }

  const custId = Number(value);
  return Number.isInteger(custId) && custId > 0 ? custId : null;
}

/**
 * The logged-in user's cust_id: needs an access token cookie and a validly
 * signed cust_id cookie.
 */
export function getSessionCustId(request: NextRequest): number | null {
  if (!request.cookies.get("iracing_access_token")?.value) return null;
  return verifyCustId(request.cookies.get(CUST_ID_COOKIE)?.value);
}
