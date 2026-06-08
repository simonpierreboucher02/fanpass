import {
  IsEthereumAddress,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
} from 'class-validator';

export class BecomeCreatorDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  bio?: string;

  @IsOptional()
  @IsEthereumAddress()
  walletAddress?: string;
}

export class UpdateCreatorDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  bio?: string;

  @IsOptional()
  @IsUrl()
  bannerUrl?: string;

  @IsOptional()
  @IsEthereumAddress()
  walletAddress?: string;

  /** JSON-serializable object of social links, stored as a string. */
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  socialLinks?: string;
}
