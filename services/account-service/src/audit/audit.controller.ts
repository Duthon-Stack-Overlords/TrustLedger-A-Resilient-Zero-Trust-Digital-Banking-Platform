import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { RolesGuard } from "../auth/roles.guard";
import { Roles } from "../auth/roles.decorator";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthenticatedUser } from "../auth/jwt.strategy";
import { AuditService } from "./audit.service";

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  // Account owner: only their own actions.
  @Get("audit-log/me")
  myAuditLog(@CurrentUser() user: AuthenticatedUser) {
    return this.auditService.listForActor(user.sub);
  }

  // Operator-only: cross-customer audit trail (FR-019 seed).
  @Get("audit-log")
  @Roles("operator")
  allAuditLog(@Query("limit") limit?: string) {
    return this.auditService.listAll(limit ? parseInt(limit, 10) : undefined);
  }
}
