import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { listCards, type Card } from "@/lib/accounts";
import { CardList } from "./card-list";

export default async function CardsPage() {
  const session = await getServerSession(authOptions);

  let cards: Card[] = [];
  let degraded = false;
  try {
    cards = await listCards(session!.accessToken!);
  } catch {
    degraded = true;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Cards</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Block or unblock a card instantly (FR-007). PIN reset lives with the future ATM/Card-network
          service.
        </p>
      </div>

      {degraded ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-400">
          Accounts service is unreachable right now — cards can&apos;t be loaded.
        </div>
      ) : (
        <CardList initialCards={cards} />
      )}
    </div>
  );
}
