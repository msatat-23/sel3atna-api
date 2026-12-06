import { Body, Controller, Patch, Req } from '@nestjs/common';
import type { Request } from 'express';
import { UserType } from '../generated/prisma/client';
import { Auth } from '../auth/auth.decorator';
import { SuppliersService } from './suppliers.service';
import { UpdateSupplierProfileDto } from './dto/update-supplier-profile.dto';

@Auth(UserType.SUPPLIER)
@Controller('supplier/profile')
export class SupplierProfileController {

    constructor(private readonly suppliersService: SuppliersService) { }

    @Patch()
    update(@Body() dto: UpdateSupplierProfileDto, @Req() req: Request) {
        return this.suppliersService.updateProfile(req.session.auth!.id, dto);
    };

};