import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PostsService } from './posts.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { OptionalJwtAuthGuard } from '../common/guards/optional-jwt-auth.guard';
import { CreatePostDto, UpdatePostDto } from './dto/posts.dto';

@Controller('posts')
export class PostsController {
  constructor(private readonly posts: PostsService) {}

  @Roles('creator', 'admin')
  @Post()
  create(@CurrentUser('id') userId: string, @Body() dto: CreatePostDto) {
    return this.posts.create(userId, dto);
  }

  @Roles('creator', 'admin')
  @Patch(':id')
  update(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body() dto: UpdatePostDto,
  ) {
    return this.posts.update(userId, id, dto);
  }

  @Roles('creator', 'admin')
  @Delete(':id')
  remove(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return this.posts.remove(userId, id);
  }

  // Public, viewer-aware feed for a creator's @username page.
  @Public()
  @UseGuards(OptionalJwtAuthGuard)
  @Get('feed/@:username')
  feed(@Param('username') username: string, @Req() req: { user?: { id: string } }) {
    return this.posts.feedForUsername(username, req.user?.id ?? null);
  }

  @Public()
  @UseGuards(OptionalJwtAuthGuard)
  @Get(':id')
  getOne(@Param('id') id: string, @Req() req: { user?: { id: string } }) {
    return this.posts.getOne(id, req.user?.id ?? null);
  }
}
