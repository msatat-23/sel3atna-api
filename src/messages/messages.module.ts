import { Module } from '@nestjs/common';
import { ShopMessagesController } from './shop-messages.controller';
import { SupplierMessagesController } from './supplier-messages.controller';
import { MessagesService } from './messages.service';

@Module({
    controllers: [ShopMessagesController, SupplierMessagesController],
    providers: [MessagesService],
})
export class MessagesModule { }