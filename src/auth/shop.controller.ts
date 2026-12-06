import {
    Body,
    Controller,
    HttpCode,
    Post,
    Get,
    Req,
    Res,
    UnauthorizedException,
    ForbiddenException
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ShopService } from './shop.service';
import { RegisterShopDto } from './dto/register-shop.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { destroySession, regenerateSession, saveSession } from '../session/session.helpers';
import { LoginDto } from './dto/login.dto';
import type { Request, Response } from 'express';
import { ConfigService } from '@nestjs/config';
import { SESSION_COOKIE, sessionCookieOptions } from '../session/session.config';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { ShopStatus } from '../generated/prisma/client';
import { UserType } from '../generated/prisma/client';
import { Auth } from './auth.decorator';

const FIFTEEN_MIN = 15 * 60_000;

@Controller('shop/auth')
export class ShopController {

    constructor(
        private readonly shopService: ShopService,
        private readonly config: ConfigService,
    ) { }

    @Post('register')
    @Throttle({ default: { limit: 5, ttl: FIFTEEN_MIN } })
    @HttpCode(201)
    async register(@Body() dto: RegisterShopDto) {
        await this.shopService.register(dto);
        return { message: 'تم إنشاء الحساب. تحقق من بريدك الإلكتروني لإدخال رمز التفعيل' };
    };

    @Post('verify-email')
    @Throttle({ default: { limit: 5, ttl: FIFTEEN_MIN } })
    @HttpCode(200)
    async verifyEmail(@Body() dto: VerifyEmailDto) {
        await this.shopService.verifyEmail(dto.email, dto.otp);
        return { message: 'تم تفعيل البريد الإلكتروني' };
    };

    @Post('resend-verification')
    @Throttle({ default: { limit: 5, ttl: FIFTEEN_MIN } })
    @HttpCode(200)
    resendVerification(@Body() dto: ForgotPasswordDto) {
        void this.shopService.resendVerification(dto.email).catch(() => { });
        return { message: 'إن كان البريد مسجلاً وغير مفعّل فسيصلك رمز التحقق' };
    };

    @Post('login')
    @Throttle({ default: { limit: 10, ttl: FIFTEEN_MIN } })
    @HttpCode(200)
    async login(@Body() dto: LoginDto, @Req() req: Request) {

        const shop = await this.shopService.validateCredentials(dto.email, dto.password);

        await regenerateSession(req);
        req.session.auth = { type: UserType.SHOP, id: shop.id };
        await saveSession(req);

        return {
            id: shop.id,
            shopName: shop.shopName,
            ownerName: shop.ownerName,
            email: shop.email,
        };
    };

    @Get('me')
    @Auth(UserType.SHOP)
    async me(@Req() req: Request) {

        const auth = req.session.auth;
        if (auth?.type !== UserType.SHOP) throw new UnauthorizedException();

        const shop = await this.shopService.findById(auth.id);

        if (!shop) throw new UnauthorizedException();

        if (shop.status !== ShopStatus.ACTIVE) {
            throw new ForbiddenException('Your Account Is Locked!!');
        }

        return shop;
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
        void this.shopService.forgotPassword(dto.email).catch(() => { });
        return { message: 'إن كان البريد مسجلاً فسيصلك رمز التحقق' };
    };

    @Post('reset-password')
    @Throttle({ default: { limit: 5, ttl: FIFTEEN_MIN } })
    @HttpCode(200)
    async resetPassword(@Body() dto: ResetPasswordDto) {
        await this.shopService.resetPassword(dto.email, dto.otp, dto.newPassword);
        return { message: 'تم تغيير كلمة المرور' };
    };

};