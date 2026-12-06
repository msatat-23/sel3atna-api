import { Module } from '@nestjs/common';
import { OtpModule } from '../auth/otp.module';
import { AdminSuppliersController } from './admin-suppliers.controller';
import { SuppliersService } from './suppliers.service';
import { SupplierProfileController } from './supplier-profile.controller';

@Module({
    imports: [OtpModule],
    controllers: [AdminSuppliersController, SupplierProfileController],
    providers: [SuppliersService],
})
export class SuppliersModule { }