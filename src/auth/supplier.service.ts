import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { OtpService } from './otp.service';
import { OtpPurpose, UserType, SupplierStatus } from '../generated/prisma/client';
import { RegisterSupplierDto } from './dto/register-supplier.dto';
import { MailService } from '../mail/mail.service';


@Injectable()
export class SupplierService {

    constructor(
        private readonly prisma: PrismaService,
        private readonly otp: OtpService,
        private readonly mail: MailService,
    ) { }

    findById(id: string) {
        return this.prisma.supplier.findUnique({
            where: { id },
            select: {
                id: true,
                companyName: true,
                contactName: true,
                email: true,
                phone: true,
                address: true,
                imagePath: true,
                status: true,
            },
        });
    };

    async register(dto: RegisterSupplierDto) {

        const exists = await this.prisma.supplier.findUnique({
            where: { email: dto.email },
            select: { id: true },
        });

        if (exists) throw new ConflictException('Email already registered');

        const supplier = await this.prisma.supplier.create({
            data: {
                companyName: dto.companyName,
                contactName: dto.contactName,
                email: dto.email,
                passwordHash: await bcrypt.hash(dto.password, 10),
                phone: dto.phone,
                address: dto.address,
            },
            select: { id: true, email: true },
        });

        void this.otp.issue(
            UserType.SUPPLIER,
            OtpPurpose.EMAIL_VERIFICATION,
            supplier.id,
            supplier.email)
            .catch(() => { });

    };

    async verifyEmail(email: string, otp: string) {

        const supplier = await this.prisma.supplier.findUnique({
            where: { email },
            select: { id: true, emailVerified: true },
        });

        if (!supplier || supplier.emailVerified) {
            throw new BadRequestException('Invalid or expired code');
        }

        await this.otp.verifyAndConsume(
            UserType.SUPPLIER,
            OtpPurpose.EMAIL_VERIFICATION,
            supplier.id, otp);

        await this.prisma.supplier.update({
            where: { id: supplier.id },
            data: { emailVerified: true },
        });

    };

    async resendVerification(email: string) {

        const supplier = await this.prisma.supplier.findUnique({
            where: { email },
            select: { id: true, email: true, emailVerified: true },
        });

        if (!supplier || supplier.emailVerified) return;

        await this.otp.issue(
            UserType.SUPPLIER,
            OtpPurpose.EMAIL_VERIFICATION,
            supplier.id,
            supplier.email);
    };

    async validateCredentials(email: string, password: string) {

        const supplier = await this.prisma.supplier.findUnique({ where: { email } });

        const valid = supplier && (await bcrypt.compare(password, supplier.passwordHash));

        if (!supplier || !valid) {
            throw new UnauthorizedException('Invalid credentials');
        }

        if (!supplier.emailVerified) {
            throw new ForbiddenException('Email not verified');
        }

        if (supplier.status === SupplierStatus.PENDING) {
            throw new ForbiddenException('Account is awaiting admin approval');
        }

        if (supplier.status === SupplierStatus.REJECTED) {
            throw new ForbiddenException('Account has been rejected');
        }

        if (supplier.status === SupplierStatus.SUSPENDED) {
            throw new ForbiddenException('Account is suspended');
        }

        return supplier;
    };

    async forgotPassword(email: string) {

        const supplier = await this.prisma.supplier.findUnique({
            where: { email },
            select: { id: true, email: true, status: true, emailVerified: true },
        });

        if (!supplier || !supplier.emailVerified || supplier.status !== SupplierStatus.ACTIVE) return;

        await this.otp.issue(
            UserType.SUPPLIER,
            OtpPurpose.PASSWORD_RESET,
            supplier.id,
            supplier.email);
    };

    async resetPassword(email: string, otp: string, newPassword: string) {

        const supplier = await this.prisma.supplier.findUnique({
            where: { email },
            select: { id: true, email: true, status: true, emailVerified: true },
        });

        if (!supplier || !supplier.emailVerified || supplier.status !== SupplierStatus.ACTIVE) {
            throw new BadRequestException('Invalid or expired code');
        }

        await this.otp.verifyAndConsume(
            UserType.SUPPLIER,
            OtpPurpose.PASSWORD_RESET,
            supplier.id,
            otp);

        await this.prisma.supplier.update({
            where: { id: supplier.id },
            data: { passwordHash: await bcrypt.hash(newPassword, 10) },
        });

        await this.otp.revokeSessions(supplier.id);

        void this.mail.sendPasswordChanged(supplier.email).catch(() => { });
    };

};