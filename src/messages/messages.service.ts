import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '../generated/prisma/client';
import { PaginationDto } from '../common/dto/pagination.dto';

export const MESSAGE_SELECT = {
    id: true,
    senderType: true,
    body: true,
    createdAt: true,
} as const;

@Injectable()
export class MessagesService {

    constructor(private readonly prisma: PrismaService) { }

    findAllForShop(shopId: string, orderId: string, query: PaginationDto) {
        return this.findAll(orderId, { id: orderId, shopId }, query);
    };

    findAllForSupplier(supplierId: string, orderId: string, query: PaginationDto) {
        return this.findAll(orderId, { id: orderId, supplierId }, query);
    };

    private async findAll(orderId: string, owned: Prisma.OrderWhereInput, { page, limit }: PaginationDto) {

        const order = await this.prisma.order.findFirst({
            where: owned,
            select: { id: true },
        });

        if (!order) throw new NotFoundException('Order not found');

        const [data, total] = await Promise.all([
            this.prisma.message.findMany({
                where: { orderId },
                select: MESSAGE_SELECT,
                orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
                skip: (page - 1) * limit,
                take: limit,
            }),
            this.prisma.message.count({ where: { orderId } }),
        ]);

        return { data, total, page, limit };
    };

};