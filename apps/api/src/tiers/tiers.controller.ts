import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { TiersService } from './tiers.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CreateTierDto, UpdateTierDto } from './dto/tiers.dto';

@Roles('creator', 'admin')
@Controller('tiers')
export class TiersController {
  constructor(private readonly tiers: TiersService) {}

  @Post()
  create(@CurrentUser('id') userId: string, @Body() dto: CreateTierDto) {
    return this.tiers.create(userId, dto);
  }

  @Get('mine')
  mine(@CurrentUser('id') userId: string) {
    return this.tiers.listForCreator(userId);
  }

  @Patch(':id')
  update(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body() dto: UpdateTierDto,
  ) {
    return this.tiers.update(userId, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return this.tiers.remove(userId, id);
  }
}
