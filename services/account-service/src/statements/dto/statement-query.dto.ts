import { IsDateString, IsIn, IsOptional } from "class-validator";

export class StatementQueryDto {
  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;

  @IsOptional()
  @IsIn(["pdf", "csv"])
  format: "pdf" | "csv" = "pdf";
}
