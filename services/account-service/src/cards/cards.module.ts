import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { AuditModule } from "../audit/audit.module";
import { CardsService } from "./cards.service";
import { CardsController } from "./cards.controller";

@Module({
  imports: [AuthModule, AuditModule],
  controllers: [CardsController],
  providers: [CardsService],
})
export class CardsModule {}
