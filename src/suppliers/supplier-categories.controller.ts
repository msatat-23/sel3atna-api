import { Body, Controller, Get, Put, Req } from '@nestjs/common';
import type { Request } from 'express';
import { UserType } from '../generated/prisma/client';
import { Auth } from '../auth/auth.decorator';
import { SuppliersService } from './suppliers.service';
import { SetSupplierCategoriesDto } from './dto/set-supplier-categories.dto';

@Auth(UserType.SUPPLIER)
@Controller('supplier/categories')
export class SupplierCategoriesController {

    constructor(private readonly suppliersService: SuppliersService) { }

    @Get()
    findMine(@Req() req: Request) {
        return this.suppliersService.getCategories(req.session.auth!.id);
    };

    @Put()
    set(@Body() dto: SetSupplierCategoriesDto, @Req() req: Request) {
        return this.suppliersService.setCategories(req.session.auth!.id, dto.categoryIds);
    };

};