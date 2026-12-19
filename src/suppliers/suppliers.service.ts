import {
    ConflictException,
    Injectable,
    NotFoundException,
    BadRequestException
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OtpService } from '../auth/otp.service';
import { Prisma, SupplierStatus } from '../generated/prisma/client';
import { SupplierDirectoryDto } from './dto/supplier-directory.dto';
import { ListSuppliersDto } from './dto/list-suppliers.dto';
import { UpdateSupplierProfileDto } from './dto/update-supplier-profile.dto';
import { deleteImage } from '../common/uploads/image-upload';
import { CacheService } from '../cache/cache.service';


type SupplierAction = 'approve' | 'reject' | 'suspend';

const TRANSITIONS: Record<SupplierAction, { from: SupplierStatus[]; to: SupplierStatus }> = {
    approve: { from: ['PENDING', 'REJECTED', 'SUSPENDED'], to: 'ACTIVE' },
    reject: { from: ['PENDING'], to: 'REJECTED' },
    suspend: { from: ['ACTIVE'], to: 'SUSPENDED' },
};

const PROFILE_SELECT = {
    id: true,
    companyName: true,
    contactName: true,
    email: true,
    phone: true,
    address: true,
    imagePath: true,
    status: true,
} as const;

const DIRECTORY_SELECT = {
    id: true,
    companyName: true,
    address: true,
    imagePath: true,
    supplierCategories: {
        where: { category: { isActive: true } },
        select: { category: { select: { id: true, name: true, slug: true } } },
    },
} as const;

@Injectable()
export class SuppliersService {

    constructor(
        private readonly prisma: PrismaService,
        private readonly otp: OtpService,
        private readonly cache: CacheService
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

        await this.cache.bump('suppliers-directory');

        if (to === SupplierStatus.SUSPENDED) {
            await this.otp.revokeSessions(id);
        }
    };

    async updateProfile(id: string, dto: UpdateSupplierProfileDto) {

        const supplier = await this.prisma.supplier.update({
            where: { id },
            data: dto,
            select: PROFILE_SELECT,
        });

        await this.cache.bump('suppliers-directory');

        return supplier;
    };

    async setImage(id: string, filename: string) {

        const imagePath = `suppliers/${filename}`;

        try {
            const { imagePath: oldPath } = await this.prisma.supplier.findUniqueOrThrow({
                where: { id },
                select: { imagePath: true },
            });

            const supplier = await this.prisma.supplier.update({
                where: { id },
                data: { imagePath },
                select: PROFILE_SELECT,
            });

            await this.cache.bump('suppliers-directory');

            void deleteImage(oldPath);

            return supplier;
        } catch (error) {
            await deleteImage(imagePath);
            throw error;
        }
    };

    async removeImage(id: string) {

        const { imagePath } = await this.prisma.supplier.findUniqueOrThrow({
            where: { id },
            select: { imagePath: true },
        });

        const supplier = await this.prisma.supplier.update({
            where: { id },
            data: { imagePath: null },
            select: PROFILE_SELECT,
        });

        await this.cache.bump('suppliers-directory');

        void deleteImage(imagePath);

        return supplier;
    };

    getCategories(supplierId: string) {

        return this.prisma.category.findMany({
            where: {
                parentId: null,
                supplierCategories: { some: { supplierId } },
            },
            select: {
                id: true,
                name: true,
                slug: true,
                isActive: true,
                children: {
                    where: { isActive: true },
                    select: { id: true, name: true, slug: true },
                    orderBy: { name: 'asc' },
                },
            },
            orderBy: { name: 'asc' },
        });

    };

    async setCategories(supplierId: string, categoryIds: string[]) {

        const current = await this.prisma.supplierCategory.findMany({
            where: { supplierId },
            select: { categoryId: true },
        });

        const currentIds = current.map(({ categoryId }) => categoryId);
        const added = categoryIds.filter((id) => !currentIds.includes(id));
        const removed = currentIds.filter((id) => !categoryIds.includes(id));

        if (added.length) {
            const validCount = await this.prisma.category.count({
                where: { id: { in: added }, parentId: null, isActive: true },
            });

            if (validCount !== added.length) {
                throw new BadRequestException('Categories must be active root categories');
            }
        }

        if (removed.length) {
            const inUse = await this.prisma.product.findFirst({
                where: {
                    supplierId,
                    isAvailable: true,
                    category: { parentId: { in: removed } },
                },
                select: { id: true },
            });

            if (inUse) {
                throw new ConflictException('Cannot remove a category that has available products');
            }
        }

        await this.prisma.$transaction([
            this.prisma.supplierCategory.deleteMany({
                where: { supplierId, categoryId: { in: removed } },
            }),
            this.prisma.supplierCategory.createMany({
                data: added.map((categoryId) => ({ supplierId, categoryId })),
            }),
        ]);

        await this.cache.bump('suppliers-directory');

        return this.getCategories(supplierId);
    };

    findDirectory(dto: SupplierDirectoryDto) {

        const { page, limit, search, categoryId } = dto;

        const variant = JSON.stringify([page, limit, search, categoryId]);

        return this.cache.remember('suppliers-directory', variant, 60 * 1000, () => this.loadDirectory(dto));
    };

    private async loadDirectory({ page, limit, search, categoryId }: SupplierDirectoryDto) {

        const where: Prisma.SupplierWhereInput = {
            status: SupplierStatus.ACTIVE,
            ...(search && { companyName: { contains: search, mode: 'insensitive' } }),
            ...(categoryId && { supplierCategories: { some: { categoryId } } }),
        };

        const [suppliers, total] = await Promise.all([
            this.prisma.supplier.findMany({
                where,
                select: DIRECTORY_SELECT,
                orderBy: { companyName: 'asc' },
                skip: (page - 1) * limit,
                take: limit,
            }),
            this.prisma.supplier.count({ where }),
        ]);

        return { data: suppliers.map(this.toDirectoryItem), total, page, limit };
    };

    async findDirectoryOne(id: string) {

        const [supplier, categories] = await Promise.all([
            this.prisma.supplier.findFirst({
                where: { id, status: SupplierStatus.ACTIVE },
                select: { id: true, companyName: true, address: true, imagePath: true },
            }),
            this.prisma.category.findMany({
                where: {
                    parentId: null,
                    isActive: true,
                    supplierCategories: { some: { supplierId: id } },
                },
                select: {
                    id: true,
                    name: true,
                    slug: true,
                    children: {
                        where: {
                            isActive: true,
                            products: { some: { supplierId: id, isAvailable: true } },
                        },
                        select: { id: true, name: true, slug: true },
                        orderBy: { name: 'asc' },
                    },
                },
                orderBy: { name: 'asc' },
            }),
        ]);

        if (!supplier) throw new NotFoundException('Supplier not found');

        return {
            ...supplier,
            categories: categories.filter(({ children }) => children.length > 0),
        };
    };

    private toDirectoryItem({ supplierCategories, ...supplier }: Prisma.SupplierGetPayload<{ select: typeof DIRECTORY_SELECT }>) {
        return { ...supplier, categories: supplierCategories.map(({ category }) => category) };
    };

};