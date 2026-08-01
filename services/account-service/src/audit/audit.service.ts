import { Injectable } from "@nestjs/common";
import type { Prisma, PrismaClient } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";

// Only mutating, security-relevant actions get audited (card block/unblock,
// linked-account create/delete) — plain reads are covered by request
// tracing/logging (Stage 3), not this table.
export type AuditAction =
  | "CARD_BLOCKED"
  | "CARD_UNBLOCKED"
  | "LINKED_ACCOUNT_CREATED"
  | "LINKED_ACCOUNT_DELETED";

type Tx = Prisma.TransactionClient | PrismaClient;

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Writes an audit row. Callers MUST invoke this from inside the same
   * Prisma transaction as the business-state write it documents (pass the
   * transaction client `tx`, not `this.prisma` directly) — so a state
   * change and its audit record always commit or roll back together.
   */
  async record(
    tx: Tx,
    params: {
      actorSub: string;
      action: AuditAction;
      resourceType: string;
      resourceId: string;
      metadata?: Record<string, unknown>;
    },
  ) {
    await tx.auditLog.create({
      data: {
        actorSub: params.actorSub,
        action: params.action,
        resourceType: params.resourceType,
        resourceId: params.resourceId,
        metadata: params.metadata as Prisma.InputJsonValue,
      },
    });
  }

  async listForActor(actorSub: string, limit = 50) {
    return this.prisma.auditLog.findMany({
      where: { actorSub },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  }

  /** Operator-only: full audit trail across all customers (seeds FR-019). */
  async listAll(limit = 200) {
    return this.prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  }
}
