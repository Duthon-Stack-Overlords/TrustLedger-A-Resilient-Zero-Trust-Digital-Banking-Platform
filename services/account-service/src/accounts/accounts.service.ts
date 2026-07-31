import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { CacheService } from "../common/cache/cache.service";
import { KafkaProducerService } from "../events/kafka-producer.service";
import { TransactionsQueryDto } from "./dto/transactions-query.dto";

const BALANCE_CACHE_TTL_SECONDS = 20;

function serializeAccount(account: {
  id: string;
  accountNumber: string;
  accountType: string;
  currency: string;
  balanceCents: bigint;
  status: string;
}) {
  return {
    id: account.id,
    accountNumber: account.accountNumber,
    accountType: account.accountType,
    currency: account.currency,
    balanceCents: account.balanceCents.toString(),
    status: account.status,
  };
}

function generateAccountNumber(): string {
  const block = () => Math.floor(1000 + Math.random() * 9000);
  return `TL-${block()}-${block()}`;
}

@Injectable()
export class AccountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    private readonly events: KafkaProducerService,
  ) {}

  async listForOwner(ownerSub: string) {
    const accounts = await this.prisma.account.findMany({ where: { ownerSub } });
    return accounts.map(serializeAccount);
  }

  // First real trigger for account.created.v1 — publishes to Kafka after the
  // row is committed so notification-service (and future consumers) only
  // ever learn about accounts that actually exist.
  async create(ownerSub: string, ownerUsername: string, accountType: "CHECKING" | "SAVINGS", currency: string) {
    const account = await this.prisma.account.create({
      data: {
        ownerSub,
        ownerUsername,
        accountNumber: generateAccountNumber(),
        accountType,
        currency,
      },
    });

    await this.events.publish({ type: "account.created.v1", accountId: account.id, ownerSub });

    return serializeAccount(account);
  }

  /**
   * Every lookup filters by ownerSub — a customer can never fetch another
   * customer's account by guessing an id (NFR-003 least-privilege at the
   * service boundary, defense-in-depth even though the gateway already
   * scopes the token to one subject).
   */
  async getOwnedAccountOrThrow(accountId: string, ownerSub: string) {
    const account = await this.prisma.account.findFirst({ where: { id: accountId, ownerSub } });
    if (!account) {
      throw new NotFoundException("account not found");
    }
    return account;
  }

  async getBalance(accountId: string, ownerSub: string) {
    const cacheKey = `balance:${accountId}`;
    const cached = await this.cache.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }

    const account = await this.getOwnedAccountOrThrow(accountId, ownerSub);
    const result = {
      accountId: account.id,
      balanceCents: account.balanceCents.toString(),
      currency: account.currency,
      asOf: new Date().toISOString(),
    };
    await this.cache.setEx(cacheKey, BALANCE_CACHE_TTL_SECONDS, JSON.stringify(result));
    return result;
  }

  async invalidateBalanceCache(accountId: string) {
    await this.cache.del(`balance:${accountId}`);
  }

  async getTransactions(accountId: string, ownerSub: string, query: TransactionsQueryDto) {
    await this.getOwnedAccountOrThrow(accountId, ownerSub);

    const where = {
      accountId,
      ...(query.from || query.to
        ? {
            occurredAt: {
              ...(query.from ? { gte: new Date(query.from) } : {}),
              ...(query.to ? { lte: new Date(query.to) } : {}),
            },
          }
        : {}),
    };

    const [total, transactions] = await Promise.all([
      this.prisma.transaction.count({ where }),
      this.prisma.transaction.findMany({
        where,
        orderBy: { occurredAt: "desc" },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);

    return {
      page: query.page,
      limit: query.limit,
      total,
      transactions: transactions.map((t) => ({
        id: t.id,
        direction: t.direction,
        amountCents: t.amountCents.toString(),
        runningBalanceCents: t.runningBalanceCents.toString(),
        description: t.description,
        counterparty: t.counterparty,
        occurredAt: t.occurredAt.toISOString(),
      })),
    };
  }
}
