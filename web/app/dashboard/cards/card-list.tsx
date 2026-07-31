"use client";

import { useState, useTransition } from "react";
import type { Card } from "@/lib/accounts";
import { useToast } from "@/components/ToastProvider";

function displayLimit(cents: string | null): string | null {
  if (!cents) return null;
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(cents) / 100);
}

export function CardList({ initialCards }: { initialCards: Card[] }) {
  const [cards, setCards] = useState(initialCards);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const { push: pushToast } = useToast();

  async function toggle(card: Card) {
    const action = card.status === "ACTIVE" ? "block" : "unblock";
    setPendingId(card.id);
    setError(null);
    try {
      const res = await fetch(`/api/cards/${card.id}/${action}`, { method: "POST" });
      if (!res.ok) {
        throw new Error(`Failed to ${action} card`);
      }
      const updated: Card = await res.json();
      startTransition(() => {
        setCards((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      });
      pushToast(
        `Card ${updated.cardNumberMasked} ${action === "block" ? "blocked" : "activated"}.`,
        "success",
      );
    } catch {
      setError(`Couldn't ${action} that card — try again.`);
      pushToast(`Couldn't ${action} that card — try again.`, "error");
    } finally {
      setPendingId(null);
    }
  }

  if (cards.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 shadow-card dark:border-slate-800 dark:bg-ink-800 dark:text-slate-400">
        No cards linked to this account.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-400">
          {error}
        </div>
      )}
      {cards.map((card) => (
        <div
          key={card.id}
          className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-ink-800"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-10 w-14 items-center justify-center rounded-md bg-gradient-to-br from-slate-700 to-slate-900 text-[10px] font-semibold tracking-wide text-white">
              {card.cardType}
            </div>
            <div>
              <p className="font-mono text-sm font-medium text-slate-900 dark:text-slate-100">
                {card.cardNumberMasked}
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {displayLimit(card.monthlySpendLimitCents) &&
                  `Monthly limit ${displayLimit(card.monthlySpendLimitCents)}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                card.status === "ACTIVE"
                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
                  : "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400"
              }`}
            >
              {card.status}
            </span>
            <button
              onClick={() => toggle(card)}
              disabled={pendingId === card.id}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {pendingId === card.id ? "Working…" : card.status === "ACTIVE" ? "Block" : "Unblock"}
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
