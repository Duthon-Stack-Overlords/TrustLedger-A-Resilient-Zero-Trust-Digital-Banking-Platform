import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { AccountsModule } from "../accounts/accounts.module";
import { StatementsService } from "./statements.service";
import { StatementsController } from "./statements.controller";

@Module({
  imports: [AuthModule, AccountsModule],
  controllers: [StatementsController],
  providers: [StatementsService],
})
export class StatementsModule {}
