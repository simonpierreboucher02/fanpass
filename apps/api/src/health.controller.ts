import { Controller, Get } from '@nestjs/common';
import { Public } from './common/decorators/public.decorator';

@Controller()
export class HealthController {
  // Served at the bare domain "/" (excluded from the global /api prefix).
  @Public()
  @Get()
  index() {
    return {
      service: 'fanpass-api',
      status: 'ok',
      docs: 'API routes are served under /api',
      endpoints: {
        health: '/api/health',
        chains: '/api/payments/chains',
        register: 'POST /api/auth/register',
        login: 'POST /api/auth/login',
        creatorProfile: '/api/creators/@:username',
        creatorFeed: '/api/posts/feed/@:username',
      },
    };
  }

  @Public()
  @Get('health')
  health() {
    return { status: 'ok', service: 'fanpass-api' };
  }
}
