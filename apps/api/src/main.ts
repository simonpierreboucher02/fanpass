import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: false });
  const config = app.get(ConfigService);

  app.use(helmet());
  app.enableCors({ origin: true, credentials: true });

  const prefix = config.get<string>('apiPrefix', 'api');
  // Keep the bare domain ("/") and "/health" outside the /api prefix.
  app.setGlobalPrefix(prefix, { exclude: ['/', 'health'] });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  );

  const port = config.get<number>('port', 4000);
  await app.listen(port);
  Logger.log(`FanPass API listening on http://localhost:${port}/${prefix}`, 'Bootstrap');
}

bootstrap();
