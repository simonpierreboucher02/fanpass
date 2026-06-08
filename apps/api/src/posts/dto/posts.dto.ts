import {
  IsEnum,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export const POST_TYPES = [
  'text',
  'markdown',
  'image',
  'video',
  'pdf',
  'audio',
  'download',
] as const;

export const VISIBILITIES = ['public', 'subscriber', 'tier'] as const;

export class CreatePostDto {
  @IsString()
  @MaxLength(200)
  title!: string;

  @IsOptional()
  @IsString()
  content?: string;

  @IsEnum(POST_TYPES)
  type!: (typeof POST_TYPES)[number];

  @IsEnum(VISIBILITIES)
  visibility!: (typeof VISIBILITIES)[number];

  // Required only when visibility === 'tier'.
  @ValidateIf((o) => o.visibility === 'tier')
  @IsUUID()
  tierId?: string;

  @IsOptional()
  @IsUrl()
  mediaUrl?: string;
}

export class UpdatePostDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsString()
  content?: string;

  @IsOptional()
  @IsEnum(POST_TYPES)
  type?: (typeof POST_TYPES)[number];

  @IsOptional()
  @IsEnum(VISIBILITIES)
  visibility?: (typeof VISIBILITIES)[number];

  @IsOptional()
  @IsUUID()
  tierId?: string;

  @IsOptional()
  @IsUrl()
  mediaUrl?: string;
}
