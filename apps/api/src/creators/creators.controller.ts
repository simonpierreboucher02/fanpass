import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { CreatorsService } from './creators.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { BecomeCreatorDto, UpdateCreatorDto } from './dto/creators.dto';

@Controller('creators')
export class CreatorsController {
  constructor(private readonly creators: CreatorsService) {}

  @Post('become')
  become(
    @CurrentUser('id') userId: string,
    @Body() dto: BecomeCreatorDto,
  ) {
    return this.creators.become(userId, dto);
  }

  @Get('me')
  me(@CurrentUser('id') userId: string) {
    return this.creators.getByUserId(userId);
  }

  @Get('me/analytics')
  analytics(@CurrentUser('id') userId: string) {
    return this.creators.getAnalytics(userId);
  }

  @Patch('me')
  update(
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateCreatorDto,
  ) {
    return this.creators.update(userId, dto);
  }

  // Public creator page: GET /api/creators/@username
  @Public()
  @Get('@:username')
  publicProfile(@Param('username') username: string) {
    return this.creators.getPublicProfile(username);
  }
}
