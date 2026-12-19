import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { NestExpressApplication } from "@nestjs/platform-express";
import { ConfigService } from '@nestjs/config';
import { createSessionMiddleware } from './session/session.config';
import { setUpSwagger } from './config/swagger.config';
import { ValidationPipe } from '@nestjs/common';
import { UPLOADS_DIR } from './common/uploads/image-upload';
import { WsAdapter } from "@nestjs/platform-ws";
import { RealtimeGateway } from './realtime/realtime.gateway';


async function bootstrap() {


  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  const config = app.get(ConfigService);

  setUpSwagger(app, config);

  const sessionMiddleware = createSessionMiddleware(config);

  app.use(sessionMiddleware);

  app.useWebSocketAdapter(new WsAdapter(app));

  app.get(RealtimeGateway).useSession(sessionMiddleware);

  app.useStaticAssets(UPLOADS_DIR, {
    prefix: '/uploads/',
    setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, forbidNonWhitelisted: true, transform: true
    }));

  const port: number = config.getOrThrow<number>("PORT");

  await app.listen(port);
};

bootstrap();
