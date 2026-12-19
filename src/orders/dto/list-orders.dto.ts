import { IsEnum, IsOptional } from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { OrderStatus } from '../../generated/prisma/client';

export class ListOrdersDto extends PaginationDto {

    @IsOptional()
    @IsEnum(OrderStatus)
    status?: OrderStatus;

};