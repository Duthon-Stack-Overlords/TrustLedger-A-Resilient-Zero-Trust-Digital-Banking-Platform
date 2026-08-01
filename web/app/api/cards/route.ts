import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";

const BASE_URL = process.env.ACCOUNT_SERVICE_URL ?? "http://localhost:3001";

// Proxies card reads to the Account Service so the bearer token stays
// server-side — the browser never holds the Keycloak access token itself.
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.accessToken) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const upstream = await fetch(`${BASE_URL}/cards`, {
    headers: { Authorization: `Bearer ${session.accessToken}` },
    cache: "no-store",
  });

  const body = await upstream.json();
  return NextResponse.json(body, { status: upstream.status });
}
