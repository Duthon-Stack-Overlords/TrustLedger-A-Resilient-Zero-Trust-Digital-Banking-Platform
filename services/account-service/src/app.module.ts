import { Module } from "@nestjs/common";
import { PrismaModule } from "./prisma/prisma.module";
import { CacheModule } from "./common/cache/cache.module";
import { EventsModule } from "./events/events.module";
import { AuthModule } from "./auth/auth.module";
import { AuditModule } from "./audit/audit.module";
import { AccountsModule } from "./accounts/accounts.module";
import { StatementsModule } from "./statements/statements.module";
import { LinkedAccountsModule } from "./linked-accounts/linked-accounts.module";
import { CardsModule } from "./cards/cards.module";
import { HealthModule } from "./health/health.module";

@Module({
  imports: [
    PrismaModule,
    CacheModule,
    EventsModule,
    AuthModule,
    AuditModule,
    AccountsModule,
    StatementsModule,
    LinkedAccountsModule,
    CardsModule,
    HealthModule,
  ],
})
export class AppModule {}
