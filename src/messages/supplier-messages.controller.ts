import { Controller, Get, Param, ParseUUIDPipe, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { UserType } from '../generated/prisma/client';
import { Auth } from '../auth/auth.decorator';
import { PaginationDto } from '../common/dto/pagination.dto';
import { MessagesService } from './messages.service';

@Auth(UserType.SUPPLIER)
@Controller('supplier/orders/:orderId/messages')
export class SupplierMessagesController {

    constructor(private readonly messagesService: MessagesService) { }

    @Get()
    findAll(
        @Param('orderId', ParseUUIDPipe) orderId: string,
        @Query() query: PaginationDto,
        @Req() req: Request,
    ) {
        return this.messagesService.findAllForSupplier(req.session.auth!.id, orderId, query);
    };

};