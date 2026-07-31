import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { SignOutButton } from "./sign-out-button";

export default async function Dashboard() {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/");
  }

  const name = session.user?.name ?? session.user?.email ?? "there";

  return (
    <main className="dashboard">
      <div className="phone">
        <div className="phone-header">
          <span>Good evening, {name.split(" ")[0]}</span>
          <SignOutButton />
        </div>
        <div className="balance-card">
          <span className="label">Checking &middot; 4471</span>
          <span className="amount">$4,230.00</span>
        </div>
        <div className="tabs">
          <span>Transfer</span>
          <span>Pay</span>
          <span>Statement</span>
          <span>More</span>
        </div>
        <p className="stub-note">
          This dashboard is a stub &mdash; balances and transactions will be
          served by the Accounts service in a later slice.
        </p>
      </div>
    </main>
  );
}
