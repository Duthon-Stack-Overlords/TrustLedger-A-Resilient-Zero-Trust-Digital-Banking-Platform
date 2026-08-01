import { IsString, IsUUID, Length } from "class-validator";

export class CreateLinkedAccountDto {
  @IsUUID()
  accountId!: string;

  @IsString()
  @Length(1, 120)
  institutionName!: string;

  @IsString()
  @Length(4, 40)
  externalAccountNumberMasked!: string;
}
