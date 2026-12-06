import { Module } from '@nestjs/common';
import { OtpModule } from '../auth/otp.module';
import { AdminsController } from './admins.controller';
import { AdminsService } from './admins.service';

@Module({
    imports: [OtpModule],
    controllers: [AdminsController],
    providers: [AdminsService],
})
export class AdminsModule { }