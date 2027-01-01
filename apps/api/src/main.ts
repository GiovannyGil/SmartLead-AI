import 'reflect-metadata';
import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { API_PREFIX, APP_NAME, APP_VERSION } from '@smartlead/shared-constants';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

async function bootstrap(): Promise<void> {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  const port = config.get<number>('API_PORT', 3001);
  const webUrl = config.get<string>('WEB_URL', 'http://localhost:3000');
  const swaggerEnabled = config.get<boolean>('SWAGGER_ENABLED', true);
  const nodeEnv = config.get<string>('NODE_ENV', 'development');

  app.setGlobalPrefix(API_PREFIX);
  app.use(helmet());
  app.enableCors({
    origin: webUrl
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  app.enableShutdownHooks();

  if (swaggerEnabled) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle(`${APP_NAME} API`)
      .setDescription('API REST principal de SmartLead AI')
      .setVersion(APP_VERSION)
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('docs', app, document);
  }

  await app.listen(port);
  const swaggerNote = swaggerEnabled
    ? ` | Swagger: http://localhost:${port}/docs`
    : '';
  logger.log(
    `${APP_NAME} API (${nodeEnv}) en http://localhost:${port}/${API_PREFIX}${swaggerNote}`,
  );
}

void bootstrap();
