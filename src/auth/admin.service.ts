import {
    Injectable,
    UnauthorizedException,
    ForbiddenException,
    BadRequestException
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { OtpService } from './otp.service';
import {
    OtpPurpose,
    UserType,
    AdminStatus
} from '../generated/prisma/client';


@Injectable()
export class AdminService {

    constructor(
        private readonly prisma: PrismaService,
        private readonly otp: OtpService,
        private readonly mail: MailService
    ) { }

    async validateCredentials(email: string, password: string) {

        const admin = await this.prisma.admin.findUnique({ where: { email } });

        const valid = admin && (await bcrypt.compare(password, admin.passwordHash));

        if (!admin || !valid) {
            throw new UnauthorizedException('Invalid credentials');
        }

        if (admin.status !== AdminStatus.ACTIVE) {
            throw new ForbiddenException('Account is not active');
        }

        return admin;
    };

    findById(id: string) {
        return this.prisma.admin.findUnique({
            where: { id },
            select: { id: true, name: true, email: true, role: true, status: true },
        });
    };

    async forgotPassword(email: string) {

        const admin = await this.prisma.admin.findUnique({
            where: { email },
            select: { id: true, email: true, status: true },
        });

        if (!admin || admin.status !== AdminStatus.ACTIVE) return;

        await this.otp.issue(
            UserType.ADMIN,
            OtpPurpose.PASSWORD_RESET,
            admin.id,
            admin.email);
    };

    async resetPassword(email: string, otp: string, newPassword: string) {

        const admin = await this.prisma.admin.findUnique({
            where: { email },
            select: { id: true, email: true, status: true },
        });

        if (!admin || admin.status !== AdminStatus.ACTIVE) {
            throw new BadRequestException('Invalid or expired code');
        }

        await this.otp.verifyAndConsume(
            UserType.ADMIN,
            OtpPurpose.PASSWORD_RESET,
            admin.id,
            otp);

        await this.prisma.admin.update({
            where: { id: admin.id },
            data: { passwordHash: await bcrypt.hash(newPassword, 10) },
        });

        await this.otp.revokeSessions(admin.id);


        void this.mail.sendPasswordChanged(admin.email).catch(() => { });

    };

};