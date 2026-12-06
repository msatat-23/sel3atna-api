import { IsEnum, IsOptional } from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { SupplierStatus } from '../../generated/prisma/client';

export class ListSuppliersDto extends PaginationDto {

    @IsOptional()
    @IsEnum(SupplierStatus)
    status?: SupplierStatus;

};  