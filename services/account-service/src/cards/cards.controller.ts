import { Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { RolesGuard } from "../auth/roles.guard";
import { Roles } from "../auth/roles.decorator";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthenticatedUser } from "../auth/jwt.strategy";
import { CardsService } from "./cards.service";

// FR-007 (cards half) / FR-015 (block/unblock scope note in cards.service.ts).
@Controller("cards")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("customer")
export class CardsController {
  constructor(private readonly cardsService: CardsService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.cardsService.listForOwner(user.sub);
  }

  @Post(":id/block")
  block(@Param("id") id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.cardsService.block(id, user.sub);
  }

  @Post(":id/unblock")
  unblock(@Param("id") id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.cardsService.unblock(id, user.sub);
  }
}
