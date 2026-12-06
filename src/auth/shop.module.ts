import { Module } from '@nestjs/common';
import { ShopController } from './shop.controller';
import { ShopService } from './shop.service';
import { OtpModule } from './otp.module';

@Module({
    imports: [OtpModule],
    controllers: [ShopController],
    providers: [ShopService],
    exports: [ShopService],
})
export class ShopAuthModule { }