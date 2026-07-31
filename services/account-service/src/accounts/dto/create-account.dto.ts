import { IsIn, IsOptional, IsString, Length } from "class-validator";

export class CreateAccountDto {
  @IsIn(["CHECKING", "SAVINGS"])
  accountType: "CHECKING" | "SAVINGS";

  @IsOptional()
  @IsString()
  @Length(3, 3)
  currency: string = "USD";
}
