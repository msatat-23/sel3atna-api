import {
    Body,
    Controller,
    ForbiddenException,
    Get,
    HttpCode,
    Post,
    Req,
    Res,
    UnauthorizedException
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { SupplierService } from './supplier.service';
import { RegisterSupplierDto } from './dto/register-supplier.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { destroySession, regenerateSession, saveSession } from '../session/session.helpers';
import type { Request, Response } from 'express';
import { UserType, SupplierStatus } from "../generated/prisma/client";
import { ConfigService } from '@nestjs/config';
import { SESSION_COOKIE, sessionCookieOptions } from '../session/session.config';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { Auth } from './auth.decorator';


const FIFTEEN_MIN = 15 * 60_000;

@Controller('supplier/auth')
export class SupplierController {

    constructor(
        private readonly supplierService: SupplierService,
        private readonly config: ConfigService,
    ) { }

    @Post('register')
    @Throttle({ default: { limit: 5, ttl: FIFTEEN_MIN } })
    @HttpCode(201)
    async register(@Body() dto: RegisterSupplierDto) {
        await this.supplierService.register(dto);
        return { message: 'تم إنشاء الحساب. فعّل بريدك الإلكتروني بالرمز المرسل إليك، ثم انتظر موافقة الإدارة' };
    };

    @Post('verify-email')
    @Throttle({ default: { limit: 5, ttl: FIFTEEN_MIN } })
    @HttpCode(200)
    async verifyEmail(@Body() dto: VerifyEmailDto) {
        await this.supplierService.verifyEmail(dto.email, dto.otp);
        return { message: 'تم تفعيل البريد الإلكتروني. حسابك الآن بانتظار موافقة الإدارة' };
    };

    @Post('resend-verification')
    @Throttle({ default: { limit: 5, ttl: FIFTEEN_MIN } })
    @HttpCode(200)
    resendVerification(@Body() dto: ForgotPasswordDto) {
        void this.supplierService.resendVerification(dto.email).catch(() => { });
        return { message: 'إن كان البريد مسجلاً وغير مفعّل فسيصلك رمز التحقق' };
    };

    @Post('login')
    @Throttle({ default: { limit: 10, ttl: FIFTEEN_MIN } })
    @HttpCode(200)
    async login(@Body() dto: LoginDto, @Req() req: Request) {

        const supplier = await this.supplierService.validateCredentials(dto.email, dto.password);

        await regenerateSession(req);
        req.session.auth = { type: UserType.SUPPLIER, id: supplier.id };
        await saveSession(req);

        return {
            id: supplier.id,
            companyName: supplier.companyName,
            contactName: supplier.contactName,
            email: supplier.email,
        };
    };

    @Get('me')
    @Auth(UserType.SUPPLIER)
    async me(@Req() req: Request) {

        const auth = req.session.auth;
        if (auth?.type !== UserType.SUPPLIER) throw new UnauthorizedException();

        const supplier = await this.supplierService.findById(auth.id);

        if (!supplier) throw new UnauthorizedException();

        if (supplier.status !== SupplierStatus.ACTIVE) {
            throw new ForbiddenException('Account is not active');
        }

        return supplier;
    };

    @Post('logout')
    @HttpCode(200)
    async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
        await destroySession(req);
        res.clearCookie(SESSION_COOKIE, sessionCookieOptions(this.config));
        return { ok: true };
    };

    @Post('forgot-password')
    @Throttle({ default: { limit: 5, ttl: FIFTEEN_MIN } })
    @HttpCode(200)
    forgotPassword(@Body() dto: ForgotPasswordDto) {
        void this.supplierService.forgotPassword(dto.email).catch(() => { });
        return { message: 'إن كان البريد مسجلاً فسيصلك رمز التحقق' };
    };

    @Post('reset-password')
    @Throttle({ default: { limit: 5, ttl: FIFTEEN_MIN } })
    @HttpCode(200)
    async resetPassword(@Body() dto: ResetPasswordDto) {
        await this.supplierService.resetPassword(dto.email, dto.otp, dto.newPassword);
        return { message: 'تم تغيير كلمة المرور' };
    };

};