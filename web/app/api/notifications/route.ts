import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";

const BASE_URL = process.env.NOTIFICATION_SERVICE_URL ?? "http://localhost:3002";

// Proxies notification reads to the Notification Service so the bearer
// token stays server-side — same pattern as app/api/cards/route.ts.
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.accessToken) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const upstream = await fetch(`${BASE_URL}/notifications`, {
    headers: { Authorization: `Bearer ${session.accessToken}` },
    cache: "no-store",
  });

  const body = await upstream.json();
  return NextResponse.json(body, { status: upstream.status });
}
