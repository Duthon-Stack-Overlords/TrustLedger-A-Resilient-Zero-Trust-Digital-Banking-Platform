import { Injectable, Logger, OnModuleDestroy } from "@nestjs/common";

// Publishes account domain events for future consumers (Payments,
// Notifications) once Kafka is stood up (Stage 2). Until KAFKA_BROKERS is
// set, this degrades to a logged no-op — Accounts must keep functioning
// standalone; nothing here should block a request on a broker that isn't
// running yet.
export type AccountEvent =
  | { type: "account.created.v1"; accountId: string; ownerSub: string }
  | { type: "account.balance-changed.v1"; accountId: string; ownerSub: string; balanceCents: string };

@Injectable()
export class KafkaProducerService implements OnModuleDestroy {
  private readonly logger = new Logger(KafkaProducerService.name);
  // Typed as `any`: kafkajs is an optional dependency, only required once
  // KAFKA_BROKERS is set (Stage 2) — Stage 0 must build without it installed.
  private producer: any | null = null;
  private connecting: Promise<void> | null = null;

  private async ensureConnected(): Promise<void> {
    const brokers = process.env.KAFKA_BROKERS;
    if (!brokers) return;
    if (this.producer) return;
    if (!this.connecting) {
      this.connecting = (async () => {
        try {
          // Lazily required so the dependency is only needed once Kafka is
          // actually configured (Stage 2) — Stage 0 doesn't need kafkajs installed.
          // eslint-disable-next-line @typescript-eslint/no-var-requires
          const { Kafka } = require("kafkajs");
          const kafka = new Kafka({ clientId: "account-service", brokers: brokers.split(",") });
          this.producer = kafka.producer();
          await this.producer!.connect();
        } catch (err) {
          this.logger.warn(`Kafka unavailable, events will be dropped: ${(err as Error).message}`);
          this.producer = null;
        }
      })();
    }
    await this.connecting;
  }

  async publish(event: AccountEvent): Promise<void> {
    await this.ensureConnected();
    if (!this.producer) {
      this.logger.debug(`Kafka not configured — dropping event ${event.type}`);
      return;
    }
    await this.producer.send({
      topic: event.type,
      messages: [{ key: event.accountId, value: JSON.stringify(event) }],
    });
  }

  async onModuleDestroy() {
    await this.producer?.disconnect();
  }
}
