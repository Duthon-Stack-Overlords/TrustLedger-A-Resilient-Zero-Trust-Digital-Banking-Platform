import { Injectable } from "@nestjs/common";
import { Notification, Prisma } from "@prisma/client";
import { Observable, Subject } from "rxjs";
import { filter } from "rxjs/operators";
import { PrismaService } from "../prisma/prisma.service";

const TOPIC_TO_TYPE: Record<string, "ACCOUNT_CREATED" | "BALANCE_CHANGED"> = {
  "account.created.v1": "ACCOUNT_CREATED",
  "account.balance-changed.v1": "BALANCE_CHANGED",
};

@Injectable()
export class NotificationsService {
  // In-process fan-out for the SSE stream below — every persisted
  // notification is pushed here, and the controller filters this single
  // stream down to one owner's connection. Fine for a single instance; a
  // multi-instance deployment would need this to run through Kafka/Redis
  // pub-sub instead so a connection on instance A sees events consumed by
  // instance B.
  private readonly events$ = new Subject<Notification>();

  constructor(private readonly prisma: PrismaService) {}

  async record(topic: string, event: { ownerSub: string } & Record<string, unknown>) {
    const type = TOPIC_TO_TYPE[topic];
    if (!type) return;

    const notification = await this.prisma.notification.create({
      data: {
        ownerSub: event.ownerSub,
        type,
        payload: event as Prisma.InputJsonValue,
      },
    });
    this.events$.next(notification);
    return notification;
  }

  async listForOwner(ownerSub: string) {
    return this.prisma.notification.findMany({
      where: { ownerSub },
      orderBy: { consumedAt: "desc" },
    });
  }

  streamForOwner(ownerSub: string): Observable<Notification> {
    return this.events$.asObservable().pipe(filter((n) => n.ownerSub === ownerSub));
  }
}
