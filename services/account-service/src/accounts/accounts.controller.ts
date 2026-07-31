import { Controller, Get, Param, Query, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { RolesGuard } from "../auth/roles.guard";
import { Roles } from "../auth/roles.decorator";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthenticatedUser } from "../auth/jwt.strategy";
import { AccountsService } from "./accounts.service";
import { TransactionsQueryDto } from "./dto/transactions-query.dto";

@Controller("accounts")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("customer")
export class AccountsController {
  constructor(private readonly accountsService: AccountsService) {}

  // FR-005: real-time account balances and transaction history.
  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.accountsService.listForOwner(user.sub);
  }

  @Get(":id/balance")
  balance(@Param("id") id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.accountsService.getBalance(id, user.sub);
  }

  @Get(":id/transactions")
  transactions(
    @Param("id") id: string,
    @Query() query: TransactionsQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.accountsService.getTransactions(id, user.sub, query);
  }
}
