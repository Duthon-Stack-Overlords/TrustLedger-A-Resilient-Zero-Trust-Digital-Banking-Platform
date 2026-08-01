import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { centsToDisplay, listAccounts, listTransactions, type Account, type Transaction } from "@/lib/accounts";

async function loadAccountData(accessToken: string) {
  try {
    const accounts = await listAccounts(accessToken);
    const primary = accounts[0] as Account | undefined;
    if (!primary) {
      return { accounts, primary: undefined, transactions: [] as Transaction[], degraded: false };
    }
    const { transactions } = await listTransactions(primary.id, accessToken, 10);
    return { accounts, primary, transactions, degraded: false };
  } catch {
    // Accounts service unreachable — degrade gracefully (NFR-009) rather
    // than taking the whole dashboard down over one dependency.
    return { accounts: [] as Account[], primary: undefined, transactions: [] as Transaction[], degraded: true };
  }
}

export default async function AccountsOverview() {
  // Layout already validated the session; re-fetch here for the token —
  // Next.js server components/layouts don't share data across the tree.
  const session = await getServerSession(authOptions);
  const { primary, transactions, degraded } = await loadAccountData(session!.accessToken!);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Accounts</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Real-time balance and transaction history (FR-005).
        </p>
      </div>

      {degraded && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-400">
          Accounts service is unreachable right now — showing limited data. Balances and history will
          return once it&apos;s back.
        </div>
      )}

      {!primary ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 shadow-card dark:border-slate-800 dark:bg-ink-800 dark:text-slate-400">
          No accounts found for this user.
        </div>
      ) : (
        <>
          <div className="rounded-xl bg-gradient-to-br from-ink-800 to-ink-700 p-6 text-white shadow-card">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-400">
                  {primary.accountType === "CHECKING" ? "Checking" : "Savings"} &middot;{" "}
                  {primary.accountNumber.slice(-4)}
                </p>
                <p className="mt-2 text-3xl font-bold tabular-nums">
                  {centsToDisplay(primary.balanceCents, primary.currency)}
                </p>
              </div>
              <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-400">
                {primary.status}
              </span>
            </div>

            <div className="mt-6 flex gap-2">
              <span className="cursor-not-allowed rounded-lg bg-white/10 px-3.5 py-2 text-xs font-medium text-white/60">
                Transfer &middot; soon
              </span>
              <span className="cursor-not-allowed rounded-lg bg-white/10 px-3.5 py-2 text-xs font-medium text-white/60">
                Pay &middot; soon
              </span>
              <a
                href={`/api/statements/${primary.id}?format=pdf`}
                className="rounded-lg bg-white/15 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-white/25"
              >
                Download statement
              </a>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-ink-800">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Recent activity</h2>
              <a
                href={`/api/statements/${primary.id}?format=csv`}
                className="text-xs font-medium text-brand-600 hover:underline dark:text-brand-500"
              >
                Export CSV
              </a>
            </div>
            {transactions.length === 0 ? (
              <p className="px-5 py-6 text-sm text-slate-500 dark:text-slate-400">No transactions yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {transactions.map((t) => (
                  <li key={t.id} className="flex items-center justify-between px-5 py-3.5">
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {t.description}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {new Date(t.occurredAt).toLocaleString("en-US", {
                          month: "short",
                          day: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                    <span
                      className={`text-sm font-semibold tabular-nums ${
                        t.direction === "DEBIT"
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-emerald-600 dark:text-emerald-400"
                      }`}
                    >
                      {t.direction === "DEBIT" ? "-" : "+"}
                      {centsToDisplay(t.amountCents, primary.currency)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
