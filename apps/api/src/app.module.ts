import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { APP_GUARD } from '@nestjs/core';
import configuration from './config/configuration';
import { DrizzleModule } from './db/drizzle.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { CreatorsModule } from './creators/creators.module';
import { TiersModule } from './tiers/tiers.module';
import { PostsModule } from './posts/posts.module';
import { SubscriptionsModule } from './subscriptions/subscriptions.module';
import { PaymentsModule } from './payments/payments.module';
import { HealthController } from './health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [configuration] }),
    ScheduleModule.forRoot(),
    DrizzleModule,
    AuthModule,
    UsersModule,
    CreatorsModule,
    TiersModule,
    PostsModule,
    SubscriptionsModule,
    PaymentsModule,
  ],
  controllers: [HealthController],
  providers: [
    // Auth is on by default everywhere; opt out with @Public().
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    // Role checks run after authentication; no-op unless @Roles() is set.
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
