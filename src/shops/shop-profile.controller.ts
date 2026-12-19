import { BadRequestException, Body, Controller, Delete, Patch, Put, Req, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { imageUpload } from '../common/uploads/image-upload';
import type { Request } from 'express';
import { UserType } from '../generated/prisma/client';
import { Auth } from '../auth/auth.decorator';
import { ShopsService } from './shops.service';
import { UpdateShopProfileDto } from './dto/update-shop-profile.dto';

@Auth(UserType.SHOP)
@Controller('shop/profile')
export class ShopProfileController {

    constructor(private readonly shopsService: ShopsService) { }

    @Patch()
    update(@Body() dto: UpdateShopProfileDto, @Req() req: Request) {
        return this.shopsService.updateProfile(req.session.auth!.id, dto);
    };

    @Put('image')
    @UseInterceptors(FileInterceptor('image', imageUpload('shops')))
    setImage(@UploadedFile() file: Express.Multer.File | undefined, @Req() req: Request) {
        if (!file) throw new BadRequestException('Image is required');
        return this.shopsService.setImage(req.session.auth!.id, file.filename);
    };

    @Delete('image')
    removeImage(@Req() req: Request) {
        return this.shopsService.removeImage(req.session.auth!.id);
    };

};