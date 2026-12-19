import { Module } from '@nestjs/common';
import { ShopOrdersController } from './shop-orders.controller';
import { SupplierOrdersController } from './supplier-orders.controller';
import { OrdersService } from './orders.service';
import { RealtimeModule } from '../realtime/realtime.module';

@Module({
    imports: [RealtimeModule],
    controllers: [ShopOrdersController, SupplierOrdersController],
    providers: [OrdersService],
})
export class OrdersModule { }