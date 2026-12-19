import {
    Body,
    Controller,
    Get,
    Param,
    ParseUUIDPipe,
    Patch,
    Post,
    Query,
    Req
} from '@nestjs/common';
import type { Request } from 'express';
import { UserType } from '../generated/prisma/client';
import { Auth } from '../auth/auth.decorator';
import { OrdersService } from './orders.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { ListOrdersDto } from './dto/list-orders.dto';
import { ShopUpdateOrderStatusDto } from './dto/shop-update-order-status.dto';

@Auth(UserType.SHOP)
@Controller('shop/orders')
export class ShopOrdersController {

    constructor(private readonly ordersService: OrdersService) { }

    @Post()
    create(@Body() dto: CreateOrderDto, @Req() req: Request) {
        return this.ordersService.create(req.session.auth!.id, dto);
    };

    @Get()
    findAll(@Query() query: ListOrdersDto, @Req() req: Request) {
        return this.ordersService.findAllForShop(req.session.auth!.id, query);
    };

    @Get(':id')
    findOne(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
        return this.ordersService.findOneForShop(req.session.auth!.id, id);
    };

    @Patch(':id/status')
    updateStatus(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() dto: ShopUpdateOrderStatusDto,
        @Req() req: Request,
    ) {
        return this.ordersService.updateStatusForShop(req.session.auth!.id, id, dto.status);
    };

};