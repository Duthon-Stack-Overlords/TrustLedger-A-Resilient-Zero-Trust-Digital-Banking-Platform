import { Controller, Get, Param, Query, Res, UseGuards } from "@nestjs/common";
import type { Response } from "express";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { RolesGuard } from "../auth/roles.guard";
import { Roles } from "../auth/roles.decorator";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthenticatedUser } from "../auth/jwt.strategy";
import { StatementsService } from "./statements.service";
import { StatementQueryDto } from "./dto/statement-query.dto";

// FR-006: users can view and download statements.
@Controller("accounts/:id/statements")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("customer")
export class StatementsController {
  constructor(private readonly statementsService: StatementsService) {}

  @Get()
  async download(
    @Param("id") accountId: string,
    @Query() query: StatementQueryDto,
    @CurrentUser() user: AuthenticatedUser,
    @Res() res: Response,
  ) {
    const buffer =
      query.format === "csv"
        ? await this.statementsService.generateCsv(accountId, user.sub, query)
        : await this.statementsService.generatePdf(accountId, user.sub, query);

    const ext = query.format === "csv" ? "csv" : "pdf";
    res.setHeader(
      "Content-Type",
      query.format === "csv" ? "text/csv" : "application/pdf",
    );
    res.setHeader("Content-Disposition", `attachment; filename="statement.${ext}"`);
    res.send(buffer);
  }
}
