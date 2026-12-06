import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomInt, timingSafeEqual } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { OtpPurpose, UserType } from '../generated/prisma/client';

const OTP_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;

@Injectable()
export class OtpService {

    constructor(
        private readonly prisma: PrismaService,
        private readonly mail: MailService,
        private readonly config: ConfigService,
    ) { }

    private hashOtp(userType: UserType, purpose: OtpPurpose, userId: string, otp: string) {

        return createHmac('sha256', this.config.get<string>('OTP_SECRET')!)
            .update(`${userType}:${purpose}:${userId}:${otp}`)
            .digest('hex');

    };

    async issue(userType: UserType, purpose: OtpPurpose, userId: string, email: string) {

        const existing = await this.prisma.otp.findUnique({
            where: { userType_userId_purpose: { userType, userId, purpose } },
        });

        if (existing && existing.createdAt.getTime() > Date.now() - RESEND_COOLDOWN_MS) {
            return;
        }

        const otp = randomInt(0, 1_000_000).toString().padStart(6, '0');

        const data = {
            otpHash: this.hashOtp(userType, purpose, userId, otp),
            attempts: 0,
            expiresAt: new Date(Date.now() + OTP_TTL_MS),
            createdAt: new Date(),
        };

        await this.prisma.otp.upsert({
            where: { userType_userId_purpose: { userType, userId, purpose } },
            create: { userType, userId, purpose, ...data },
            update: data,
        });

        await this.mail.sendOtp(email, otp, purpose);

    };


    async verifyAndConsume(userType: UserType, purpose: OtpPurpose, userId: string, otp: string) {

        const fail = () => new BadRequestException('Invalid or expired code');


        const { count } = await this.prisma.otp.updateMany(
            {
                where: {
                    userType,
                    userId,
                    purpose,
                    attempts: { lt: MAX_ATTEMPTS },
                    expiresAt: { gt: new Date() },
                },
                data: { attempts: { increment: 1 } },
            });

        if (count === 0) throw fail();

        const record = await this.prisma.otp.findUnique({
            where: { userType_userId_purpose: { userType, userId, purpose } },
        });

        if (!record) throw fail();

        const expected = Buffer.from(record.otpHash, 'hex');
        const actual = Buffer.from(this.hashOtp(userType, purpose, userId, otp), 'hex');
        if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
            throw fail();
        }


        const { count: deleted } = await this.prisma.otp.deleteMany({
            where: { id: record.id },
        });

        if (deleted === 0) throw fail();

    };

    async revokeSessions(userId: string) {
        await this.prisma.session.deleteMany({
            where: { sess: { path: ['auth', 'id'], equals: userId } },
        });
    };

};
