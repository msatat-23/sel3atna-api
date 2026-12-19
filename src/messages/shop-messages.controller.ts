import { Controller, Get, Param, ParseUUIDPipe, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { UserType } from '../generated/prisma/client';
import { Auth } from '../auth/auth.decorator';
import { PaginationDto } from '../common/dto/pagination.dto';
import { MessagesService } from './messages.service';

@Auth(UserType.SHOP)
@Controller('shop/orders/:orderId/messages')
export class ShopMessagesController {

    constructor(private readonly messagesService: MessagesService) { }

    @Get()
    findAll(
        @Param('orderId', ParseUUIDPipe) orderId: string,
        @Query() query: PaginationDto,
        @Req() req: Request,
    ) {
        return this.messagesService.findAllForShop(req.session.auth!.id, orderId, query);
    };

};