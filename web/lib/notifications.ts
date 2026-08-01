// Server-side client for the Notification Service (services/notification-service).
// Called from Server Components only — same pattern as lib/accounts.ts.

export type NotificationType = "ACCOUNT_CREATED" | "BALANCE_CHANGED";

export interface Notification {
  id: string;
  ownerSub: string;
  type: NotificationType;
  payload: Record<string, unknown>;
  consumedAt: string;
}

const BASE_URL = process.env.NOTIFICATION_SERVICE_URL ?? "http://localhost:3002";

export async function listNotifications(accessToken: string): Promise<Notification[]> {
  const res = await fetch(`${BASE_URL}/notifications`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`notification-service /notifications responded ${res.status}`);
  }
  return res.json();
}

export function describeNotification(notification: Notification): string {
  switch (notification.type) {
    case "ACCOUNT_CREATED":
      return "A new account was opened.";
    case "BALANCE_CHANGED":
      return "Your account balance changed.";
    default:
      return "New account activity.";
  }
}
