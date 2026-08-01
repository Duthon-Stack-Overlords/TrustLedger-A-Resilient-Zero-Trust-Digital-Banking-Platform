import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { AccountsModule } from "../accounts/accounts.module";
import { AuditModule } from "../audit/audit.module";
import { LinkedAccountsService } from "./linked-accounts.service";
import { LinkedAccountsController } from "./linked-accounts.controller";

@Module({
  imports: [AuthModule, AccountsModule, AuditModule],
  controllers: [LinkedAccountsController],
  providers: [LinkedAccountsService],
})
export class LinkedAccountsModule {}
