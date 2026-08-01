import { SignOutButton } from "@/app/dashboard/sign-out-button";
import { NotificationBell } from "@/components/dashboard/NotificationBell";
import type { Notification } from "@/lib/notifications";

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export function Topbar({ name, initialNotifications }: { name: string; initialNotifications: Notification[] }) {
  return (
    <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3.5 dark:border-slate-800 dark:bg-ink-800 md:px-8">
      <div className="flex items-center gap-2 md:hidden">
        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-500 text-xs font-bold text-white">
          T
        </span>
        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">TrustLedger</span>
      </div>
      <div className="hidden text-sm text-slate-500 dark:text-slate-400 md:block">
        Signed in with Keycloak &middot; MFA verified
      </div>

      <div className="flex items-center gap-3">
        <NotificationBell initialNotifications={initialNotifications} />
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
            {initials(name)}
          </span>
          <span className="hidden text-sm font-medium text-slate-800 dark:text-slate-200 sm:inline">
            {name}
          </span>
        </div>
        <SignOutButton />
      </div>
    </header>
  );
}
