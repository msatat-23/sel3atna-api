import { IsIn } from 'class-validator';
import { OrderStatus } from '../../generated/prisma/client';

export class SupplierUpdateOrderStatusDto {

    @IsIn([OrderStatus.CANCELLED, OrderStatus.DELIVERED])
    status: typeof OrderStatus.CANCELLED | typeof OrderStatus.DELIVERED;

};