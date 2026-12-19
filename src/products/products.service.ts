import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { toSlug } from '../common/slug';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ListMyProductsDto } from './dto/list-my-products.dto';
import { isUUID } from 'class-validator';
import { deleteImage } from '../common/uploads/image-upload';
import { Prisma, SupplierStatus } from '../generated/prisma/client';
import { CatalogProductsDto } from './dto/catalog-products.dto';
import { CacheService } from '../cache/cache.service';

const PRODUCT_SELECT = {
    id: true,
    categoryId: true,
    name: true,
    slug: true,
    description: true,
    unit: true,
    price: true,
    minOrderQuantity: true,
    imagePath: true,
    isAvailable: true,
    createdAt: true,
    updatedAt: true,
} as const;

const CATALOG_SELECT = {
    id: true,
    categoryId: true,
    name: true,
    slug: true,
    description: true,
    unit: true,
    price: true,
    minOrderQuantity: true,
    imagePath: true,
} as const;

@Injectable()
export class ProductsService {

    constructor(
        private readonly prisma: PrismaService,
        private readonly cache: CacheService
    ) { }

    async findMine(supplierId: string, { page, limit, categoryId, isAvailable }: ListMyProductsDto) {

        const where = { supplierId, categoryId, isAvailable };

        const [data, total] = await Promise.all([
            this.prisma.product.findMany({
                where,
                select: PRODUCT_SELECT,
                orderBy: { createdAt: 'desc' },
                skip: (page - 1) * limit,
                take: limit,
            }),
            this.prisma.product.count({ where }),
        ]);

        return { data, total, page, limit };
    };

    async create(supplierId: string, dto: CreateProductDto) {

        await this.assertCategoryAllowed(supplierId, dto.categoryId);

        const product = await this.prisma.product.create({
            data: { ...dto, supplierId, slug: toSlug(dto.name) },
            select: PRODUCT_SELECT,
        });

        await this.cache.bump(this.catalogCacheName(supplierId));

        return product;
    };

    async update(supplierId: string, id: string, dto: UpdateProductDto) {

        const product = await this.prisma.product.findFirst({
            where: { id, supplierId },
            select: { name: true, categoryId: true, isAvailable: true },
        });

        if (!product) throw new NotFoundException('Product not found');

        const categoryId = dto.categoryId ?? product.categoryId;
        const categoryChanged = categoryId !== product.categoryId;
        const enabling = dto.isAvailable === true && !product.isAvailable;

        if (categoryChanged || enabling) {
            await this.assertCategoryAllowed(supplierId, categoryId);
        }

        const renamed = dto.name !== undefined && dto.name !== product.name;

        const updated = await this.prisma.product.update({
            where: { id },
            data: {
                ...dto,
                ...(renamed && { slug: toSlug(dto.name!) }),
            },
            select: PRODUCT_SELECT,
        });

        await this.cache.bump(this.catalogCacheName(supplierId));

        return updated;
    };

    private async assertCategoryAllowed(supplierId: string, categoryId: string) {

        const category = await this.prisma.category.findFirst({
            where: {
                id: categoryId,
                isActive: true,
                parent: {
                    isActive: true,
                    supplierCategories: { some: { supplierId } },
                },
            },
            select: { id: true },
        });

        if (!category) {
            throw new BadRequestException('Category must be an active sub-category of one of your categories');
        }
    };

    async setImage(supplierId: string, id: string, filename: string) {

        const imagePath = `products/${filename}`;

        try {
            if (!isUUID(id)) throw new NotFoundException('Product not found');

            const product = await this.prisma.product.findFirst({
                where: { id, supplierId },
                select: { imagePath: true },
            });

            if (!product) throw new NotFoundException('Product not found');

            const updated = await this.prisma.product.update({
                where: { id },
                data: { imagePath },
                select: PRODUCT_SELECT,
            });

            await this.cache.bump(this.catalogCacheName(supplierId));

            void deleteImage(product.imagePath);

            return updated;
        } catch (error) {
            await deleteImage(imagePath);
            throw error;
        }
    };

    async removeImage(supplierId: string, id: string) {

        const product = await this.prisma.product.findFirst({
            where: { id, supplierId },
            select: { imagePath: true },
        });

        if (!product) throw new NotFoundException('Product not found');

        const updated = await this.prisma.product.update({
            where: { id },
            data: { imagePath: null },
            select: PRODUCT_SELECT,
        });

        await this.cache.bump(this.catalogCacheName(supplierId));

        void deleteImage(product.imagePath);

        return updated;
    };

    async findForShop(supplierId: string, dto: CatalogProductsDto) {

        const supplier = await this.prisma.supplier.findFirst({
            where: { id: supplierId, status: SupplierStatus.ACTIVE },
            select: { id: true },
        });

        if (!supplier) throw new NotFoundException('Supplier not found');

        const { page, limit, search, categoryId } = dto;

        const variant = JSON.stringify([page, limit, search, categoryId]);

        return this.cache.remember(
            this.catalogCacheName(supplierId),
            variant,
            60 * 1000,
            () => this.loadForShop(supplierId, dto),
        );
    };

    private async loadForShop(supplierId: string, { page, limit, search, categoryId }: CatalogProductsDto) {

        const where: Prisma.ProductWhereInput = {
            supplierId,
            isAvailable: true,
            category: { isActive: true, parent: { isActive: true } },
            ...(categoryId && {
                OR: [{ categoryId }, { category: { parentId: categoryId } }],
            }),
            ...(search && { name: { contains: search, mode: 'insensitive' } }),
        };

        const [data, total] = await Promise.all([
            this.prisma.product.findMany({
                where,
                select: CATALOG_SELECT,
                orderBy: { name: 'asc' },
                skip: (page - 1) * limit,
                take: limit,
            }),
            this.prisma.product.count({ where }),
        ]);

        return { data, total, page, limit };
    };

    private catalogCacheName(supplierId: string) {
        return `supplier-products:${supplierId}`;
    };

};