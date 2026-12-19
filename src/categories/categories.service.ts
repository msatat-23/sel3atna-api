import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { toSlug } from '../common/slug';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { CacheService } from '../cache/cache.service';

const ADMIN_SELECT = {
    id: true,
    name: true,
    slug: true,
    parentId: true,
    isActive: true,
    createdAt: true,
} as const;

@Injectable()
export class CategoriesService {

    constructor(
        private readonly prisma: PrismaService,
        private readonly cache: CacheService
    ) { }

    findActive() {
        return this.cache.remember('categories', 'active', 10 * 60 * 1000, () =>
            this.prisma.category.findMany({
                where: { parentId: null, isActive: true },
                select: {
                    id: true,
                    name: true,
                    slug: true,
                    children: {
                        where: { isActive: true },
                        select: { id: true, name: true, slug: true },
                        orderBy: { name: 'asc' },
                    },
                },
                orderBy: { name: 'asc' },
            }),
        );
    };

    findAll() {
        return this.prisma.category.findMany({
            where: { parentId: null },
            select: {
                ...ADMIN_SELECT,
                children: { select: ADMIN_SELECT, orderBy: { name: 'asc' } },
            },
            orderBy: { name: 'asc' },
        });
    };

    async create(dto: CreateCategoryDto) {

        if (dto.parentId) {

            const parent = await this.prisma.category.findUnique({
                where: { id: dto.parentId },
                select: { parentId: true },
            });

            if (!parent) throw new NotFoundException('Parent category not found');

            if (parent.parentId) {
                throw new BadRequestException('Parent must be a root category');
            }

        }

        await this.assertNameFree(dto.name);

        const created = await this.prisma.category.create({
            data: {
                name: dto.name,
                slug: await this.uniqueSlug(dto.name),
                parentId: dto.parentId,
            },
            select: ADMIN_SELECT,
        });

        await this.cache.bump('categories');

        return created;

    };

    async update(id: string, dto: UpdateCategoryDto) {

        const category = await this.prisma.category.findUnique({
            where: { id },
            select: { name: true },
        });

        if (!category) throw new NotFoundException('Category not found');

        const renamed = dto.name !== undefined && dto.name !== category.name;

        if (renamed) await this.assertNameFree(dto.name!, id);

        const updated = await this.prisma.category.update({
            where: { id },
            data: {
                name: dto.name,
                isActive: dto.isActive,
                ...(renamed && { slug: await this.uniqueSlug(dto.name!, id) }),
            },
            select: ADMIN_SELECT,
        });

        await this.cache.bump('categories');

        return updated;
    };

    private async assertNameFree(name: string, excludeId?: string) {

        const clash = await this.prisma.category.findFirst({
            where: { name, id: { not: excludeId } },
            select: { id: true },
        });

        if (clash) throw new ConflictException('Category name already exists');
    };

    private async uniqueSlug(name: string, excludeId?: string) {

        const base = toSlug(name);

        const clash = await this.prisma.category.findFirst({
            where: { slug: base, id: { not: excludeId } },
            select: { id: true },
        });

        return clash ? `${base}-${randomBytes(3).toString('hex')}` : base;
    };

};