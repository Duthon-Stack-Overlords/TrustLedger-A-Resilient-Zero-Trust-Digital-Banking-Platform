import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";

const TOPIC_TO_TYPE: Record<string, "ACCOUNT_CREATED" | "BALANCE_CHANGED"> = {
  "account.created.v1": "ACCOUNT_CREATED",
  "account.balance-changed.v1": "BALANCE_CHANGED",
};

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async record(topic: string, event: { ownerSub: string } & Record<string, unknown>) {
    const type = TOPIC_TO_TYPE[topic];
    if (!type) return;

    return this.prisma.notification.create({
      data: {
        ownerSub: event.ownerSub,
        type,
        payload: event as Prisma.InputJsonValue,
      },
    });
  }

  async listForOwner(ownerSub: string) {
    return this.prisma.notification.findMany({
      where: { ownerSub },
      orderBy: { consumedAt: "desc" },
    });
  }
}
