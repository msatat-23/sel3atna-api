import { IsEnum, IsOptional } from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { ShopStatus } from '../../generated/prisma/client';

export class ListShopsDto extends PaginationDto {

    @IsOptional()
    @IsEnum(ShopStatus)
    status?: ShopStatus;

};