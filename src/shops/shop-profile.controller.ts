import { Body, Controller, Patch, Req } from '@nestjs/common';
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

};