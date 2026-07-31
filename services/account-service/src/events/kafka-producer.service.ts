import { Injectable, Logger, OnModuleDestroy } from "@nestjs/common";
import { Kafka, Producer } from "kafkajs";

// Publishes account domain events to Kafka for downstream consumers (first
// consumer: notification-service). Until KAFKA_BROKERS is set, this degrades
// to a logged no-op — Accounts must keep functioning standalone; nothing
// here should block a request on a broker that isn't running or reachable.
export type AccountEvent =
  | { type: "account.created.v1"; accountId: string; ownerSub: string }
  | { type: "account.balance-changed.v1"; accountId: string; ownerSub: string; balanceCents: string };

@Injectable()
export class KafkaProducerService implements OnModuleDestroy {
  private readonly logger = new Logger(KafkaProducerService.name);
  private producer: Producer | null = null;
  private connecting: Promise<void> | null = null;

  private async ensureConnected(): Promise<void> {
    const brokers = process.env.KAFKA_BROKERS;
    if (!brokers) return;
    if (this.producer) return;
    if (!this.connecting) {
      this.connecting = (async () => {
        try {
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
