import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";

const BASE_URL = process.env.ACCOUNT_SERVICE_URL ?? "http://localhost:3001";

// Proxies card.block/card.unblock (the only two mutating card actions the
// Account Service exposes) so the bearer token stays server-side.
export async function POST(
  _request: Request,
  { params }: { params: { id: string; action: string } },
) {
  const session = await getServerSession(authOptions);
  if (!session?.accessToken) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  if (params.action !== "block" && params.action !== "unblock") {
    return NextResponse.json({ message: "unknown action" }, { status: 404 });
  }

  const upstream = await fetch(`${BASE_URL}/cards/${params.id}/${params.action}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${session.accessToken}` },
  });

  const body = await upstream.json();
  return NextResponse.json(body, { status: upstream.status });
}
