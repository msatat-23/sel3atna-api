import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OtpService } from '../auth/otp.service';
import { ShopStatus } from '../generated/prisma/client';
import { ListShopsDto } from './dto/list-shops.dto';
import { UpdateShopProfileDto } from './dto/update-shop-profile.dto';
import { deleteImage } from '../common/uploads/image-upload';

type ShopAction = 'suspend' | 'activate';

const TRANSITIONS: Record<ShopAction, { from: ShopStatus; to: ShopStatus }> = {
    suspend: { from: 'ACTIVE', to: 'SUSPENDED' },
    activate: { from: 'SUSPENDED', to: 'ACTIVE' },
};

const PROFILE_SELECT = {
    id: true,
    shopName: true,
    ownerName: true,
    email: true,
    phone: true,
    address: true,
    imagePath: true,
    status: true,
} as const;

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
            select: PROFILE_SELECT,
        });
    };

    async setImage(id: string, filename: string) {

        const imagePath = `shops/${filename}`;

        try {
            const { imagePath: oldPath } = await this.prisma.shop.findUniqueOrThrow({
                where: { id },
                select: { imagePath: true },
            });

            const shop = await this.prisma.shop.update({
                where: { id },
                data: { imagePath },
                select: PROFILE_SELECT,
            });

            void deleteImage(oldPath);

            return shop;
        } catch (error) {
            await deleteImage(imagePath);
            throw error;
        }
    };

    async removeImage(id: string) {

        const { imagePath } = await this.prisma.shop.findUniqueOrThrow({
            where: { id },
            select: { imagePath: true },
        });

        const shop = await this.prisma.shop.update({
            where: { id },
            data: { imagePath: null },
            select: PROFILE_SELECT,
        });

        void deleteImage(imagePath);

        return shop;
    };

};