import { Body, Controller, ForbiddenException, Get, HttpCode, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { AdminService } from './admin.service';
import { LoginDto } from './dto/login.dto';
import { SESSION_COOKIE, sessionCookieOptions } from '../session/session.config';
import { destroySession, regenerateSession, saveSession } from '../session/session.helpers';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { Throttle } from '@nestjs/throttler';
import { AdminStatus } from '../generated/prisma/client';
import { UserType } from '../generated/prisma/client';
import { Auth } from './auth.decorator';

const FIFTEEN_MIN = 15 * 60_000;

@Controller('admin/auth')
export class AdminController {

    constructor(
        private readonly adminService: AdminService,
        private readonly config: ConfigService,
    ) { }

    @Post('login')
    @Throttle({ default: { limit: 10, ttl: FIFTEEN_MIN } })
    @HttpCode(200)
    async login(@Body() dto: LoginDto, @Req() req: Request) {

        const admin =
            await this.adminService.validateCredentials(dto.email, dto.password);

        await regenerateSession(req);
        req.session.auth = { type: UserType.ADMIN, id: admin.id };
        await saveSession(req);

        return {
            id: admin.id,
            name: admin.name,
            email: admin.email,
            role: admin.role
        };
    };

    @Get('me')
    @Auth(UserType.ADMIN)
    async me(@Req() req: Request) {
        const auth = req.session.auth;
        if (auth?.type !== UserType.ADMIN) throw new UnauthorizedException();

        const admin = await this.adminService.findById(auth.id);

        if (!admin) {
            throw new UnauthorizedException();
        }

        if (admin.status !== AdminStatus.ACTIVE) {
            throw new ForbiddenException("Your Account Is Locked!!");
        }

        return admin;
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
        void this.adminService.forgotPassword(dto.email).catch(() => { });
        return { message: 'إن كان البريد مسجلاً فسيصلك رمز التحقق' };
    };

    @Post('reset-password')
    @Throttle({ default: { limit: 5, ttl: FIFTEEN_MIN } })
    @HttpCode(200)
    async resetPassword(@Body() dto: ResetPasswordDto) {
        await this.adminService.resetPassword(dto.email, dto.otp, dto.newPassword);
        return { message: 'تم تغيير كلمة المرور' };
    };

};