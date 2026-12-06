import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { OtpService } from '../auth/otp.service';
import { AdminRole, AdminStatus } from '../generated/prisma/client';
import { PaginationDto } from '../common/dto/pagination.dto';
import { CreateAdminDto } from './dto/create-admin.dto';

type AdminAction = 'suspend' | 'activate';

const TRANSITIONS: Record<AdminAction, { from: AdminStatus[]; to: AdminStatus }> = {
    suspend: { from: ['ACTIVE'], to: 'SUSPENDED' },
    activate: { from: ['SUSPENDED'], to: 'ACTIVE' },
};

@Injectable()
export class AdminsService {

    constructor(
        private readonly prisma: PrismaService,
        private readonly otp: OtpService,
    ) { }

    async create(dto: CreateAdminDto) {

        const exists = await this.prisma.admin.findUnique({
            where: { email: dto.email },
            select: { id: true },
        });

        if (exists) throw new ConflictException('Email already registered');

        return this.prisma.admin.create({
            data: {
                name: dto.name,
                email: dto.email,
                passwordHash: await bcrypt.hash(dto.password, 10),
            },
            select: { id: true, name: true, email: true, role: true, status: true },
        });
    };

    async findAll({ page, limit }: PaginationDto) {

        const [data, total] = await Promise.all([
            this.prisma.admin.findMany({
                select: {
                    id: true,
                    name: true,
                    email: true,
                    role: true,
                    status: true,
                    createdAt: true,
                },
                orderBy: { createdAt: 'desc' },
                skip: (page - 1) * limit,
                take: limit,
            }),
            this.prisma.admin.count(),
        ]);

        return { data, total, page, limit };
    };

    async changeStatus(id: string, action: AdminAction) {

        const { from, to } = TRANSITIONS[action];

        const admin = await this.prisma.admin.findUnique({
            where: { id },
            select: { role: true, status: true },
        });

        if (!admin) throw new NotFoundException('Admin not found');

        if (admin.role === AdminRole.SUPERADMIN) {
            throw new ForbiddenException('Cannot change a super admin');
        }

        if (!from.includes(admin.status)) {
            throw new ConflictException(`Not allowed while status is ${admin.status}`);
        }

        await this.prisma.admin.update({
            where: { id },
            data: { status: to },
        });

        if (to === AdminStatus.SUSPENDED) {
            await this.otp.revokeSessions(id);
        }
    };

};