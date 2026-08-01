import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { SignInButton } from "./sign-in-button";

const FEATURES = [
  {
    title: "Zero-trust access",
    body: "Every request — customer, ATM, or internal service — is independently verified with short-lived tokens and MFA. No single credential unlocks the network.",
  },
  {
    title: "Isolated services",
    body: "Accounts, Payments, Loans, and Cards each run as their own service with their own database. A fault in one can't cascade into the rest.",
  },
  {
    title: "Built-in recovery",
    body: "Continuous encrypted backups and automated failover mean the platform can recover from a regional compromise in minutes, not months.",
  },
];

export default async function Home() {
  const session = await getServerSession(authOptions);

  // Only bounce to the dashboard with a session that can actually
  // authenticate — a session stuck with a failed token refresh must fall
  // through to sign-in, otherwise it bounces right back from /dashboard.
  if (session && !session.error) {
    redirect("/dashboard");
  }

  return (
    <main className="min-h-screen bg-ink-900 text-slate-50">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <span className="flex items-center gap-2 text-sm font-semibold tracking-wide">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-500 text-xs font-bold">
            T
          </span>
          TrustLedger
        </span>
        <SignInButton className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-800">
          Sign In
        </SignInButton>
      </header>

      <section className="mx-auto max-w-3xl px-6 pb-20 pt-16 text-center sm:pt-24">
        <span className="text-xs font-semibold uppercase tracking-widest text-brand-500">
          Resilient, zero-trust digital banking
        </span>
        <h1 className="mt-4 text-4xl font-bold leading-tight sm:text-5xl">
          Banking that can&apos;t be taken down by a single point of failure.
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-slate-300">
          TrustLedger replaces one master key and one monolithic core with independently verified
          requests and independently isolated services &mdash; so a single compromise never takes
          down accounts, payments, and ATMs together again.
        </p>
        <div className="mt-8 flex justify-center">
          <SignInButton className="rounded-lg bg-brand-500 px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-brand-600">
            Get started
          </SignInButton>
        </div>
      </section>

      <section className="border-t border-slate-800 bg-ink-800">
        <div className="mx-auto grid max-w-6xl gap-6 px-6 py-16 sm:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-xl border border-slate-800 bg-ink-900 p-6">
              <h2 className="text-sm font-semibold text-slate-50">{f.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="mx-auto max-w-6xl px-6 py-8 text-center text-xs text-slate-500">
        TrustLedger &middot; Duothan 6.0 &middot; Stack Overlords
      </footer>
    </main>
  );
}
