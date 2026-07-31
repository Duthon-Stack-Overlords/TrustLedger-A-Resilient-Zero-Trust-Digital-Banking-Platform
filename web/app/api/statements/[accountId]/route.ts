import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";

const BASE_URL = process.env.ACCOUNT_SERVICE_URL ?? "http://localhost:3001";

// Proxies statement downloads so the Account Service's bearer-token
// requirement stays enforced — a plain <a href> to the service directly
// can't attach the session's Authorization header.
export async function GET(request: NextRequest, { params }: { params: { accountId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.accessToken) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const format = request.nextUrl.searchParams.get("format") ?? "pdf";
  const upstream = await fetch(
    `${BASE_URL}/accounts/${params.accountId}/statements?format=${format}`,
    { headers: { Authorization: `Bearer ${session.accessToken}` } },
  );

  if (!upstream.ok) {
    return NextResponse.json({ message: "statement unavailable" }, { status: upstream.status });
  }

  return new NextResponse(upstream.body, {
    status: 200,
    headers: {
      "Content-Type": upstream.headers.get("Content-Type") ?? "application/octet-stream",
      "Content-Disposition": upstream.headers.get("Content-Disposition") ?? "attachment",
    },
  });
}
