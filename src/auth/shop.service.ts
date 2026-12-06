import {
    ConflictException,
    Injectable,
    BadRequestException,
    UnauthorizedException,
    ForbiddenException
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { OtpService } from './otp.service';
import { OtpPurpose, UserType, ShopStatus } from '../generated/prisma/client';
import { RegisterShopDto } from './dto/register-shop.dto';
import { MailService } from '../mail/mail.service';

@Injectable()
export class ShopService {

    constructor(
        private readonly prisma: PrismaService,
        private readonly otp: OtpService,
        private readonly mail: MailService,
    ) { }

    findById(id: string) {
        return this.prisma.shop.findUnique({
            where: { id },
            select: {
                id: true,
                shopName: true,
                ownerName: true,
                email: true,
                phone: true,
                address: true,
                imagePath: true,
                status: true,
            },
        });
    };

    async register(dto: RegisterShopDto) {

        const exists = await this.prisma.shop.findUnique({
            where: { email: dto.email },
            select: { id: true },
        });

        if (exists) throw new ConflictException('Email already registered');

        const shop = await this.prisma.shop.create({
            data: {
                shopName: dto.shopName,
                ownerName: dto.ownerName,
                email: dto.email,
                passwordHash: await bcrypt.hash(dto.password, 10),
                phone: dto.phone,
                address: dto.address,
            },
            select: { id: true, email: true },
        });

        void this.otp.issue(
            UserType.SHOP,
            OtpPurpose.EMAIL_VERIFICATION,
            shop.id,
            shop.email)
            .catch(() => { });

    };

    async verifyEmail(email: string, otp: string) {

        const shop = await this.prisma.shop.findUnique({
            where: { email },
            select: { id: true, emailVerified: true },
        });

        if (!shop || shop.emailVerified) {
            throw new BadRequestException('Invalid or expired code');
        }

        await this.otp.verifyAndConsume(
            UserType.SHOP,
            OtpPurpose.EMAIL_VERIFICATION,
            shop.id, otp);

        await this.prisma.shop.update({
            where: { id: shop.id },
            data: { emailVerified: true },
        });

    };

    async resendVerification(email: string) {

        const shop = await this.prisma.shop.findUnique({
            where: { email },
            select: { id: true, email: true, emailVerified: true },
        });

        if (!shop || shop.emailVerified) return;

        await this.otp.issue(
            UserType.SHOP,
            OtpPurpose.EMAIL_VERIFICATION,
            shop.id,
            shop.email);
    };

    async validateCredentials(email: string, password: string) {

        const shop = await this.prisma.shop.findUnique({ where: { email } });

        const valid = shop && (await bcrypt.compare(password, shop.passwordHash));

        if (!shop || !valid) {
            throw new UnauthorizedException('Invalid credentials');
        }

        if (!shop.emailVerified) {
            throw new ForbiddenException('Email not verified');
        }

        if (shop.status !== ShopStatus.ACTIVE) {
            throw new ForbiddenException('Account is not active');
        }

        return shop;
    };

    async forgotPassword(email: string) {

        const shop = await this.prisma.shop.findUnique({
            where: { email },
            select: { id: true, email: true, status: true, emailVerified: true },
        });

        if (!shop || !shop.emailVerified || shop.status !== ShopStatus.ACTIVE) return;

        await this.otp.issue(
            UserType.SHOP,
            OtpPurpose.PASSWORD_RESET,
            shop.id,
            shop.email);

    };

    async resetPassword(email: string, otp: string, newPassword: string) {

        const shop = await this.prisma.shop.findUnique({
            where: { email },
            select: { id: true, email: true, status: true, emailVerified: true },
        });

        if (!shop || !shop.emailVerified || shop.status !== ShopStatus.ACTIVE) {
            throw new BadRequestException('Invalid or expired code');
        }

        await this.otp.verifyAndConsume(
            UserType.SHOP,
            OtpPurpose.PASSWORD_RESET,
            shop.id,
            otp);

        await this.prisma.shop.update({
            where: { id: shop.id },
            data: { passwordHash: await bcrypt.hash(newPassword, 10) },
        });

        await this.otp.revokeSessions(shop.id);

        void this.mail.sendPasswordChanged(shop.email).catch(() => { });

    };

};