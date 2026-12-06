import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OtpService } from '../auth/otp.service';
import { SupplierStatus } from '../generated/prisma/client';
import { ListSuppliersDto } from './dto/list-suppliers.dto';
import { UpdateSupplierProfileDto } from './dto/update-supplier-profile.dto';

type SupplierAction = 'approve' | 'reject' | 'suspend';

const TRANSITIONS: Record<SupplierAction, { from: SupplierStatus[]; to: SupplierStatus }> = {
    approve: { from: ['PENDING', 'REJECTED', 'SUSPENDED'], to: 'ACTIVE' },
    reject: { from: ['PENDING'], to: 'REJECTED' },
    suspend: { from: ['ACTIVE'], to: 'SUSPENDED' },
};

@Injectable()
export class SuppliersService {

    constructor(
        private readonly prisma: PrismaService,
        private readonly otp: OtpService,
    ) { }

    async findAll({ page, limit, status }: ListSuppliersDto) {

        const where = { status };

        const [data, total] = await Promise.all([
            this.prisma.supplier.findMany({
                where,
                select: {
                    id: true,
                    companyName: true,
                    contactName: true,
                    email: true,
                    phone: true,
                    address: true,
                    status: true,
                    emailVerified: true,
                    createdAt: true,
                },
                orderBy: { createdAt: 'desc' },
                skip: (page - 1) * limit,
                take: limit,
            }),
            this.prisma.supplier.count({ where }),
        ]);

        return { data, total, page, limit };
    };

    async changeStatus(id: string, action: SupplierAction) {

        const { from, to } = TRANSITIONS[action];

        const supplier = await this.prisma.supplier.findUnique({
            where: { id },
            select: { status: true, emailVerified: true },
        });

        if (!supplier) throw new NotFoundException('Supplier not found');

        if (!from.includes(supplier.status)) {
            throw new ConflictException(`Not allowed while status is ${supplier.status}`);
        }

        if (to === SupplierStatus.ACTIVE && !supplier.emailVerified) {
            throw new ConflictException('Email not verified');
        }

        await this.prisma.supplier.update({
            where: { id },
            data: { status: to },
        });

        if (to === SupplierStatus.SUSPENDED) {
            await this.otp.revokeSessions(id);
        }
    };

    updateProfile(id: string, dto: UpdateSupplierProfileDto) {
        return this.prisma.supplier.update({
            where: { id },
            data: dto,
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

};