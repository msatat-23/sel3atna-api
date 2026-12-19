import {
    Body,
    Controller,
    Get,
    Param,
    ParseUUIDPipe,
    Patch,
    Query,
    Req
} from '@nestjs/common';
import type { Request } from 'express';
import { UserType } from '../generated/prisma/client';
import { Auth } from '../auth/auth.decorator';
import { OrdersService } from './orders.service';
import { ListOrdersDto } from './dto/list-orders.dto';
import { SupplierUpdateOrderStatusDto } from './dto/supplier-update-order-status.dto';

@Auth(UserType.SUPPLIER)
@Controller('supplier/orders')
export class SupplierOrdersController {

    constructor(private readonly ordersService: OrdersService) { }

    @Get()
    findAll(@Query() query: ListOrdersDto, @Req() req: Request) {
        return this.ordersService.findAllForSupplier(req.session.auth!.id, query);
    };

    @Get(':id')
    findOne(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
        return this.ordersService.findOneForSupplier(req.session.auth!.id, id);
    };

    @Patch(':id/status')
    updateStatus(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() dto: SupplierUpdateOrderStatusDto,
        @Req() req: Request,
    ) {
        return this.ordersService.updateStatusForSupplier(req.session.auth!.id, id, dto.status);
    };

};