import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { AccountsService } from "../accounts/accounts.service";
import { AuditService } from "../audit/audit.service";
import { CreateLinkedAccountDto } from "./dto/create-linked-account.dto";

@Injectable()
export class LinkedAccountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accountsService: AccountsService,
    private readonly auditService: AuditService,
  ) {}

  async listForOwner(ownerSub: string) {
    return this.prisma.linkedAccount.findMany({ where: { ownerSub } });
  }

  async create(ownerSub: string, dto: CreateLinkedAccountDto) {
    await this.accountsService.getOwnedAccountOrThrow(dto.accountId, ownerSub);

    return this.prisma.$transaction(async (tx) => {
      const linkedAccount = await tx.linkedAccount.create({
        data: {
          accountId: dto.accountId,
          ownerSub,
          institutionName: dto.institutionName,
          externalAccountNumberMasked: dto.externalAccountNumberMasked,
        },
      });

      await this.auditService.record(tx, {
        actorSub: ownerSub,
        action: "LINKED_ACCOUNT_CREATED",
        resourceType: "linked_account",
        resourceId: linkedAccount.id,
        metadata: { institutionName: dto.institutionName },
      });

      return linkedAccount;
    });
  }

  async delete(id: string, ownerSub: string) {
    const existing = await this.prisma.linkedAccount.findFirst({ where: { id, ownerSub } });
    if (!existing) {
      throw new NotFoundException("linked account not found");
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.linkedAccount.delete({ where: { id } });
      await this.auditService.record(tx, {
        actorSub: ownerSub,
        action: "LINKED_ACCOUNT_DELETED",
        resourceType: "linked_account",
        resourceId: id,
      });
    });
  }
}
