import { Body, Controller, Delete, Get, HttpCode, Param, Post, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { RolesGuard } from "../auth/roles.guard";
import { Roles } from "../auth/roles.decorator";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthenticatedUser } from "../auth/jwt.strategy";
import { LinkedAccountsService } from "./linked-accounts.service";
import { CreateLinkedAccountDto } from "./dto/create-linked-account.dto";

// FR-007: users can manage linked accounts and cards (linked-accounts half).
@Controller("linked-accounts")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("customer")
export class LinkedAccountsController {
  constructor(private readonly linkedAccountsService: LinkedAccountsService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.linkedAccountsService.listForOwner(user.sub);
  }

  @Post()
  create(@Body() dto: CreateLinkedAccountDto, @CurrentUser() user: AuthenticatedUser) {
    return this.linkedAccountsService.create(user.sub, dto);
  }

  @Delete(":id")
  @HttpCode(204)
  async remove(@Param("id") id: string, @CurrentUser() user: AuthenticatedUser) {
    await this.linkedAccountsService.delete(id, user.sub);
  }
}
