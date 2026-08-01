import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { AuditService } from "../audit/audit.service";

@Injectable()
export class CardsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async listForOwner(ownerSub: string) {
    return this.prisma.card.findMany({ where: { ownerSub } });
  }

  private async setStatus(id: string, ownerSub: string, status: "ACTIVE" | "BLOCKED") {
    const card = await this.prisma.card.findFirst({ where: { id, ownerSub } });
    if (!card) {
      throw new NotFoundException("card not found");
    }
    if (card.status === status) {
      throw new ConflictException(`card is already ${status.toLowerCase()}`);
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.card.update({ where: { id }, data: { status } });
      await this.auditService.record(tx, {
        actorSub: ownerSub,
        action: status === "BLOCKED" ? "CARD_BLOCKED" : "CARD_UNBLOCKED",
        resourceType: "card",
        resourceId: id,
      });
      return updated;
    });
  }

  // FR-015 scope note: this is a metadata flag only (Accounts' view of the
  // card). PIN reset and physical card operations belong to a future
  // ATM/Card-network service with HSM-backed access, not here.
  block(id: string, ownerSub: string) {
    return this.setStatus(id, ownerSub, "BLOCKED");
  }

  unblock(id: string, ownerSub: string) {
    return this.setStatus(id, ownerSub, "ACTIVE");
  }
}
