// /app/api/auth/me/route.ts
// Returns current user info from httpOnly cookies — safe for frontend

import { NextRequest, NextResponse } from "next/server";
import { getSessionCustId } from "../../../lib/session";

export async function GET(request: NextRequest) {
  const custId = getSessionCustId(request);
  const displayName = request.cookies.get("iracing_display_name")?.value;

  if (!custId) {
    return NextResponse.json({ authenticated: false });
  }

  return NextResponse.json({
    authenticated: true,
    cust_id: custId,
    display_name: displayName ? decodeURIComponent(displayName) : "Driver",
  });
}
