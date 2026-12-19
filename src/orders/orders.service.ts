import {
    BadRequestException,
    Injectable,
    NotFoundException,
    ConflictException
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
    OrderStatus,
    Prisma,
    SupplierStatus
} from '../generated/prisma/client';
import { CreateOrderDto } from './dto/create-order.dto';
import { ListOrdersDto } from './dto/list-orders.dto';
import { RealtimeGateway } from '../realtime/realtime.gateway';

const MAX_TOTAL = new Prisma.Decimal('99999999999999.99');

const ORDER_SELECT = {
    id: true,
    shopId: true,
    supplierId: true,
    status: true,
    totalAmount: true,
    notes: true,
    createdAt: true,
    updatedAt: true,
    orderItems: {
        select: {
            id: true,
            productId: true,
            productNameSnapshot: true,
            unitSnapshot: true,
            unitPriceSnapshot: true,
            quantity: true,
            itemTotal: true,
        },
    },
} as const;

const SHOP_ORDER_SUPPLIER = {
    select: { id: true, companyName: true, imagePath: true },
} as const;

const SHOP_ORDER_LIST_SELECT = {
    id: true,
    supplierId: true,
    status: true,
    totalAmount: true,
    createdAt: true,
    updatedAt: true,
    supplier: SHOP_ORDER_SUPPLIER,
    _count: { select: { orderItems: true } },
} as const;

const SUPPLIER_ORDER_SHOP = {
    select: { id: true, shopName: true, imagePath: true },
} as const;

const SUPPLIER_ORDER_LIST_SELECT = {
    id: true,
    shopId: true,
    status: true,
    totalAmount: true,
    createdAt: true,
    updatedAt: true,
    shop: SUPPLIER_ORDER_SHOP,
    _count: { select: { orderItems: true } },
} as const;

@Injectable()
export class OrdersService {

    constructor(
        private readonly prisma: PrismaService,
        private readonly realtime: RealtimeGateway
    ) { }

    create(shopId: string, { supplierId, items, notes }: CreateOrderDto) {

        return this.prisma.$transaction(async (tx) => {

            const supplier = await tx.supplier.findFirst({
                where: { id: supplierId, status: SupplierStatus.ACTIVE },
                select: { id: true },
            });

            if (!supplier) throw new NotFoundException('Supplier not found');

            const products = await tx.product.findMany({
                where: {
                    id: { in: items.map(({ productId }) => productId) },
                    supplierId,
                    isAvailable: true,
                    category: { isActive: true, parent: { isActive: true } },
                },
                select: {
                    id: true,
                    name: true,
                    unit: true,
                    price: true,
                    minOrderQuantity: true,
                },
            });

            const byId =
                new Map(products.map((product) => [product.id, product]));

            let total = new Prisma.Decimal(0);

            const orderItems = items.map(({ productId, quantity }) => {

                const product = byId.get(productId);

                if (!product) {
                    throw new BadRequestException(`Product ${productId} is not available from this supplier`);
                }

                const qty = new Prisma.Decimal(quantity);

                if (qty.lt(product.minOrderQuantity)) {
                    throw new BadRequestException(
                        `Quantity for "${product.name}" must be at least ${product.minOrderQuantity}`);
                }

                const itemTotal = product.price.mul(qty).toDecimalPlaces(2);
                total = total.add(itemTotal);

                return {
                    productId,
                    productNameSnapshot: product.name,
                    unitSnapshot: product.unit,
                    unitPriceSnapshot: product.price,
                    quantity: qty,
                    itemTotal,
                };
            });

            if (total.gt(MAX_TOTAL)) {
                throw new BadRequestException('Order total is too large');
            }

            return tx.order.create({
                data: {
                    shopId,
                    supplierId,
                    totalAmount: total,
                    notes,
                    orderItems: { create: orderItems },
                },
                select: ORDER_SELECT,
            });
        });
    };

    async findAllForShop(shopId: string, { page, limit, status }: ListOrdersDto) {

        const where: Prisma.OrderWhereInput = { shopId, ...(status && { status }) };

        const [data, total] = await Promise.all([
            this.prisma.order.findMany({
                where,
                select: SHOP_ORDER_LIST_SELECT,
                orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
                skip: (page - 1) * limit,
                take: limit,
            }),
            this.prisma.order.count({ where }),
        ]);

        return { data, total, page, limit };
    };

    async findOneForShop(shopId: string, id: string) {

        const order = await this.prisma.order.findFirst({
            where: { id, shopId },
            select: { ...ORDER_SELECT, supplier: SHOP_ORDER_SUPPLIER },
        });

        if (!order) throw new NotFoundException('Order not found');

        return order;
    };

    async findAllForSupplier(supplierId: string, { page, limit, status }: ListOrdersDto) {

        const where: Prisma.OrderWhereInput = { supplierId, ...(status && { status }) };

        const [data, total] = await Promise.all([
            this.prisma.order.findMany({
                where,
                select: SUPPLIER_ORDER_LIST_SELECT,
                orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
                skip: (page - 1) * limit,
                take: limit,
            }),
            this.prisma.order.count({ where }),
        ]);

        return { data, total, page, limit };
    };

    async findOneForSupplier(supplierId: string, id: string) {

        const order = await this.prisma.order.findFirst({
            where: { id, supplierId },
            select: { ...ORDER_SELECT, shop: SUPPLIER_ORDER_SHOP },
        });

        if (!order) throw new NotFoundException('Order not found');

        return order;
    };

    updateStatusForShop(shopId: string, id: string, status: OrderStatus) {
        return this.changeStatus({ id, shopId }, status);
    };

    updateStatusForSupplier(supplierId: string, id: string, status: OrderStatus) {
        return this.changeStatus({ id, supplierId }, status);
    };

    private async changeStatus(owned: Prisma.OrderWhereInput, status: OrderStatus) {

        const { count } = await this.prisma.order.updateMany({
            where: { ...owned, status: OrderStatus.NEW },
            data: { status },
        });

        if (count === 0) {

            const order = await this.prisma.order.findFirst({
                where: owned,
                select: { id: true },
            });

            if (!order) throw new NotFoundException('Order not found');

            throw new ConflictException('Order status can no longer be changed');
        }

        const order = await this.prisma.order.findFirst({ where: owned, select: ORDER_SELECT });

        if (order) this.realtime.notifyOrderUpdated(order.id, order.status, order.updatedAt);

        return order;
    };

};