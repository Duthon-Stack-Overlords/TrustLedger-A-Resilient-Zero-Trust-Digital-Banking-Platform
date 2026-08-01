import { Module } from "@nestjs/common";
import { PrismaModule } from "./prisma/prisma.module";
import { EventsModule } from "./events/events.module";
import { NotificationsModule } from "./notifications/notifications.module";
import { HealthModule } from "./health/health.module";

@Module({
  imports: [PrismaModule, EventsModule, NotificationsModule, HealthModule],
})
export class AppModule {}
