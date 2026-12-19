import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { UserType } from '../generated/prisma/client';
import { Auth } from '../auth/auth.decorator';
import { SuppliersService } from './suppliers.service';
import { SupplierDirectoryDto } from './dto/supplier-directory.dto';

@Auth(UserType.SHOP)
@Controller('suppliers')
export class SuppliersController {

    constructor(private readonly suppliersService: SuppliersService) { }

    @Get()
    findAll(@Query() query: SupplierDirectoryDto) {
        return this.suppliersService.findDirectory(query);
    };

    @Get(':id')
    findOne(@Param('id', ParseUUIDPipe) id: string) {
        return this.suppliersService.findDirectoryOne(id);
    };

};