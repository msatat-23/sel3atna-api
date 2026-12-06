import { PartialType, PickType } from '@nestjs/mapped-types';
import { RegisterShopDto } from '../../auth/dto/register-shop.dto';

export class UpdateShopProfileDto extends PartialType(
    PickType(RegisterShopDto,
        ['shopName', 'ownerName', 'phone', 'address'] as const),
) { };