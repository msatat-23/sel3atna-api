import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OtpService } from '../auth/otp.service';
import { ShopStatus } from '../generated/prisma/client';
import { ListShopsDto } from './dto/list-shops.dto';
import { UpdateShopProfileDto } from './dto/update-shop-profile.dto';

type ShopAction = 'suspend' | 'activate';

const TRANSITIONS: Record<ShopAction, { from: ShopStatus; to: ShopStatus }> = {
    suspend: { from: 'ACTIVE', to: 'SUSPENDED' },
    activate: { from: 'SUSPENDED', to: 'ACTIVE' },
};

@Injectable()
export class ShopsService {

    constructor(
        private readonly prisma: PrismaService,
        private readonly otp: OtpService,
    ) { }

    async findAll({ page, limit, status }: ListShopsDto) {

        const where = { status };

        const [data, total] = await Promise.all([
            this.prisma.shop.findMany({
                where,
                select: {
                    id: true,
                    shopName: true,
                    ownerName: true,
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
            this.prisma.shop.count({ where }),
        ]);

        return { data, total, page, limit };
    };

    async changeStatus(id: string, action: ShopAction) {

        const { from, to } = TRANSITIONS[action];

        const shop = await this.prisma.shop.findUnique({
            where: { id },
            select: { status: true },
        });

        if (!shop) throw new NotFoundException('Shop not found');

        if (shop.status !== from) {
            throw new ConflictException(`Not allowed while status is ${shop.status}`);
        }

        await this.prisma.shop.update({
            where: { id },
            data: { status: to },
        });

        if (to === ShopStatus.SUSPENDED) {
            await this.otp.revokeSessions(id);
        }
    };

    updateProfile(id: string, dto: UpdateShopProfileDto) {
        return this.prisma.shop.update({
            where: { id },
            data: dto,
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

};