import type { ReactNode } from "react";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { MobileNav } from "@/components/dashboard/MobileNav";
import { Topbar } from "@/components/dashboard/Topbar";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/");
  }

  // A refresh failure means the session can no longer prove who the user
  // is. Redirecting to "/" would just bounce back here (the broken cookie
  // is still present), so route through sign-out to actually clear it.
  if (session.error === "RefreshAccessTokenError" || !session.accessToken) {
    redirect("/api/auth/signout?callbackUrl=/");
  }

  const name = session.user?.name ?? session.user?.email ?? "there";

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-ink-900">
      <Sidebar />
      <div className="flex min-h-screen flex-1 flex-col pb-14 md:pb-0">
        <Topbar name={name} />
        <main className="flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
      <MobileNav />
    </div>
  );
}
