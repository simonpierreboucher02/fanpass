import { Module } from '@nestjs/common';
import { PostsController } from './posts.controller';
import { PostsService } from './posts.service';
import { CreatorsModule } from '../creators/creators.module';
import { TiersModule } from '../tiers/tiers.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';

@Module({
  imports: [CreatorsModule, TiersModule, SubscriptionsModule],
  controllers: [PostsController],
  providers: [PostsService],
})
export class PostsModule {}
