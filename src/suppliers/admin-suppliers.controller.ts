import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { UserType } from '../generated/prisma/client';
import { Auth } from '../auth/auth.decorator';
import { SuppliersService } from './suppliers.service';
import { ListSuppliersDto } from './dto/list-suppliers.dto';

@Auth(UserType.ADMIN)
@Controller('admin/suppliers')
export class AdminSuppliersController {

    constructor(private readonly suppliersService: SuppliersService) { }

    @Get()
    findAll(@Query() query: ListSuppliersDto) {
        return this.suppliersService.findAll(query);
    };

    @Post(':id/approve')
    @HttpCode(200)
    async approve(@Param('id', ParseUUIDPipe) id: string) {
        await this.suppliersService.changeStatus(id, 'approve');
        return { message: 'تم قبول المورد' };
    };

    @Post(':id/reject')
    @HttpCode(200)
    async reject(@Param('id', ParseUUIDPipe) id: string) {
        await this.suppliersService.changeStatus(id, 'reject');
        return { message: 'تم رفض المورد' };
    };

    @Post(':id/suspend')
    @HttpCode(200)
    async suspend(@Param('id', ParseUUIDPipe) id: string) {
        await this.suppliersService.changeStatus(id, 'suspend');
        return { message: 'تم إيقاف المورد' };
    };

};