import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { AdminRole, UserType } from '../generated/prisma/client';
import { Auth } from '../auth/auth.decorator';
import { PaginationDto } from '../common/dto/pagination.dto';
import { AdminsService } from './admins.service';
import { CreateAdminDto } from './dto/create-admin.dto';

@Auth(UserType.ADMIN, AdminRole.SUPERADMIN)
@Controller('admin/admins')
export class AdminsController {

    constructor(private readonly adminsService: AdminsService) { }

    @Post()
    create(@Body() dto: CreateAdminDto) {
        return this.adminsService.create(dto);
    };

    @Get()
    findAll(@Query() query: PaginationDto) {
        return this.adminsService.findAll(query);
    };

    @Post(':id/suspend')
    @HttpCode(200)
    async suspend(@Param('id', ParseUUIDPipe) id: string) {
        await this.adminsService.changeStatus(id, 'suspend');
        return { message: 'تم إيقاف المدير' };
    };

    @Post(':id/activate')
    @HttpCode(200)
    async activate(@Param('id', ParseUUIDPipe) id: string) {
        await this.adminsService.changeStatus(id, 'activate');
        return { message: 'تم تفعيل المدير' };
    };

};