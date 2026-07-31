import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

const BASE_URL = process.env.NOTIFICATION_SERVICE_URL ?? "http://localhost:3002";

// Never cache/pre-render this route — it holds an open SSE connection.
export const dynamic = "force-dynamic";

// Proxies the Notification Service's SSE stream to the browser. The bearer
// token is attached here, server-side, because a browser EventSource can't
// send an Authorization header itself — the client instead authenticates to
// this route the normal way, via its NextAuth session cookie.
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.accessToken) {
    return new Response("Unauthorized", { status: 401 });
  }

  const upstream = await fetch(`${BASE_URL}/notifications/stream`, {
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
      Accept: "text/event-stream",
    },
    cache: "no-store",
  });

  if (!upstream.ok || !upstream.body) {
    return new Response("Upstream error", { status: upstream.status || 502 });
  }

  return new Response(upstream.body, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
