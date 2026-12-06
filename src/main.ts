import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { NestExpressApplication } from "@nestjs/platform-express";
import { ConfigService } from '@nestjs/config';
import { createSessionMiddleware } from './session/session.config';
import { setUpSwagger } from './config/swagger.config';
import { ValidationPipe } from '@nestjs/common';

async function bootstrap() {


  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  const config = app.get(ConfigService);

  setUpSwagger(app, config);

  app.use(createSessionMiddleware(config));

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, forbidNonWhitelisted: true, transform: true
    }));

  const port: number = config.getOrThrow<number>("PORT");

  await app.listen(port);
};

bootstrap();
