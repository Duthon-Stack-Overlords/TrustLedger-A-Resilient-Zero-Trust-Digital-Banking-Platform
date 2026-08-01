import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Consumer, Kafka } from "kafkajs";
import { NotificationsService } from "../notifications/notifications.service";

const TOPICS = ["account.created.v1", "account.balance-changed.v1"];

// This service's entire purpose is consuming account-service's Kafka
// events, so — unlike the producer side in account-service, which degrades
// silently when KAFKA_BROKERS is unset — kafkajs is a real, always-present
// dependency here.
@Injectable()
export class KafkaConsumerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(KafkaConsumerService.name);
  private consumer: Consumer | null = null;

  constructor(private readonly notifications: NotificationsService) {}

  async onModuleInit() {
    const brokers = process.env.KAFKA_BROKERS;
    if (!brokers) {
      this.logger.warn("KAFKA_BROKERS not set — notification-service will not consume any events");
      return;
    }

    // Don't block app startup on the broker/topics being ready — a topic
    // doesn't exist until account-service's producer first publishes to it,
    // and this service may well come up before that ever happens. Retry
    // with backoff in the background instead of crashing the app.
    this.connectWithRetry(brokers).catch((err) => {
      this.logger.error(`Kafka consumer gave up connecting: ${(err as Error).message}`);
    });
  }

  private async connectWithRetry(brokers: string, attempt = 0): Promise<void> {
    try {
      const kafka = new Kafka({ clientId: "notification-service", brokers: brokers.split(",") });
      const consumer = kafka.consumer({ groupId: "notification-service" });
      await consumer.connect();
      await consumer.subscribe({ topics: TOPICS, fromBeginning: false });
      await consumer.run({
        eachMessage: async ({ topic, message }) => {
          if (!message.value) return;
          const event = JSON.parse(message.value.toString());
          this.logger.log(`Consumed ${topic}: ${JSON.stringify(event)}`);
          await this.notifications.record(topic, event);
        },
      });
      this.consumer = consumer;
      this.logger.log(`Kafka consumer connected and subscribed to ${TOPICS.join(", ")}`);
    } catch (err) {
      const delayMs = Math.min(30_000, 1_000 * 2 ** attempt);
      this.logger.warn(
        `Kafka connect/subscribe failed (${(err as Error).message}), retrying in ${delayMs}ms`,
      );
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      return this.connectWithRetry(brokers, attempt + 1);
    }
  }

  async onModuleDestroy() {
    await this.consumer?.disconnect();
  }
}
