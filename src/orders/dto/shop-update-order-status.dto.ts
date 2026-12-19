import { IsIn } from 'class-validator';
import { OrderStatus } from '../../generated/prisma/client';

export class ShopUpdateOrderStatusDto {

    @IsIn([OrderStatus.CANCELLED])
    status: typeof OrderStatus.CANCELLED;

};