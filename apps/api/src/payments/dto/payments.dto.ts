import { IsInt, IsString, IsUUID, Matches } from 'class-validator';

export class CreatePaymentRequestDto {
  @IsUUID()
  tierId!: string;

  @IsInt()
  chainId!: number;
}

export class SubmitTxDto {
  @IsString()
  @Matches(/^0x[a-fA-F0-9]{64}$/, { message: 'invalid transaction hash' })
  txHash!: string;
}
