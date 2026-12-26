import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule } from '@nestjs/config';
import { envValidation } from './common/validators/env.validation';
import { PrismaModule } from './prisma/prisma.module';
import { AdminAuthModule } from './auth/admin.module';
import { MailModule } from './mail/mail.module';
import { OtpModule } from './auth/otp.module';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD } from "@nestjs/core";
import { ShopAuthModule } from './auth/shop.module';
import { SupplierAuthModule } from './auth/supplier.module';
import { AdminsModule } from './admins/admins.module';
import { ShopsModule } from './shops/shops.module';
import { SuppliersModule } from './suppliers/suppliers.module';
import { CategoriesModule } from './categories/categories.module';
import { ProductsModule } from './products/products.module';
import { OrdersModule } from './orders/orders.module';
import { MessagesModule } from './messages/messages.module';
import { RealtimeModule } from './realtime/realtime.module';
import { AppCacheModule } from './cache/cache.module';
import { OriginGuard } from './common/guards/origin.guard';

@Module({
  imports: [
    ConfigModule.forRoot({
      envFilePath: process.env.NODE_ENV === "development" ? ".env.development" : ".env",
      validationSchema: envValidation,
      isGlobal: true,
    }),
    ThrottlerModule.forRoot({ throttlers: [{ ttl: 60_000, limit: 100 }], }),
    PrismaModule,
    AdminAuthModule,
    MailModule,
    ShopAuthModule,
    SupplierAuthModule,
    OtpModule,
    AdminsModule,
    ShopsModule,
    SuppliersModule,
    CategoriesModule,
    ProductsModule,
    OrdersModule,
    MessagesModule,
    RealtimeModule,
    AppCacheModule
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_GUARD, useClass: OriginGuard },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule { }
