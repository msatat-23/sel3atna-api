import { BadRequestException, Body, Controller, Delete, Patch, Put, Req, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { imageUpload } from '../common/uploads/image-upload';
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

    @Put('image')
    @UseInterceptors(FileInterceptor('image', imageUpload('suppliers')))
    setImage(@UploadedFile() file: Express.Multer.File | undefined, @Req() req: Request) {
        if (!file) throw new BadRequestException('Image is required');
        return this.suppliersService.setImage(req.session.auth!.id, file.filename);
    };

    @Delete('image')
    removeImage(@Req() req: Request) {
        return this.suppliersService.removeImage(req.session.auth!.id);
    };

};