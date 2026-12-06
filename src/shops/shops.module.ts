import { Module } from '@nestjs/common';
import { OtpModule } from '../auth/otp.module';
import { AdminShopsController } from './admin-shops.controller';
import { ShopsService } from './shops.service';
import { ShopProfileController } from './shop-profile.controller';

@Module({
    imports: [OtpModule],
    controllers: [AdminShopsController, ShopProfileController],
    providers: [ShopsService],
})
export class ShopsModule { }