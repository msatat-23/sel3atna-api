import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { UserType } from '../generated/prisma/client';
import { Auth } from '../auth/auth.decorator';
import { ShopsService } from './shops.service';
import { ListShopsDto } from './dto/list-shops.dto';

@Auth(UserType.ADMIN)
@Controller('admin/shops')
export class AdminShopsController {

    constructor(private readonly shopsService: ShopsService) { }

    @Get()
    findAll(@Query() query: ListShopsDto) {
        return this.shopsService.findAll(query);
    };

    @Post(':id/suspend')
    @HttpCode(200)
    async suspend(@Param('id', ParseUUIDPipe) id: string) {
        await this.shopsService.changeStatus(id, 'suspend');
        return { message: 'تم إيقاف المحل' };
    };

    @Post(':id/activate')
    @HttpCode(200)
    async activate(@Param('id', ParseUUIDPipe) id: string) {
        await this.shopsService.changeStatus(id, 'activate');
        return { message: 'تم تفعيل المحل' };
    };

};