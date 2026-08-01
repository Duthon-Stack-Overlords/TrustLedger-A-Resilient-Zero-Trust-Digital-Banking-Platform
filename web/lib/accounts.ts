// Server-side client for the Account Service (services/account-service).
// Called from Server Components only — the bearer token never reaches the
// browser beyond what NextAuth's session already exposes.

export interface Account {
  id: string;
  accountNumber: string;
  accountType: string;
  currency: string;
  balanceCents: string;
  status: string;
}

export interface Transaction {
  id: string;
  direction: "CREDIT" | "DEBIT";
  amountCents: string;
  runningBalanceCents: string;
  description: string;
  counterparty: string | null;
  occurredAt: string;
}

export interface TransactionsPage {
  page: number;
  limit: number;
  total: number;
  transactions: Transaction[];
}

export interface Card {
  id: string;
  accountId: string;
  cardNumberMasked: string;
  cardType: string;
  status: "ACTIVE" | "BLOCKED";
  monthlySpendLimitCents: string | null;
}

const BASE_URL = process.env.ACCOUNT_SERVICE_URL ?? "http://localhost:3001";

async function accountServiceFetch<T>(path: string, accessToken: string): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`account-service ${path} responded ${res.status}`);
  }
  return res.json();
}

export function listAccounts(accessToken: string): Promise<Account[]> {
  return accountServiceFetch<Account[]>("/accounts", accessToken);
}

export function listTransactions(
  accountId: string,
  accessToken: string,
  limit = 5,
): Promise<TransactionsPage> {
  return accountServiceFetch<TransactionsPage>(
    `/accounts/${accountId}/transactions?limit=${limit}`,
    accessToken,
  );
}

export function listCards(accessToken: string): Promise<Card[]> {
  return accountServiceFetch<Card[]>("/cards", accessToken);
}

export function centsToDisplay(cents: string, currency: string): string {
  const amount = Number(BigInt(cents)) / 100;
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount);
}
