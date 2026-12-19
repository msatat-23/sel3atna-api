import { Type } from 'class-transformer';
import {
    ArrayMaxSize,
    ArrayMinSize,
    ArrayUnique,
    IsArray,
    IsNumber,
    IsOptional,
    IsPositive,
    IsString,
    IsUUID,
    Max,
    MaxLength,
    ValidateNested
} from 'class-validator';

export class CreateOrderItemDto {

    @IsUUID()
    productId: string;

    @IsNumber({ maxDecimalPlaces: 3 })
    @IsPositive()
    @Max(999_999_999)
    quantity: number;

};

export class CreateOrderDto {

    @IsUUID()
    supplierId: string;

    @IsArray()
    @ArrayMinSize(1)
    @ArrayMaxSize(100)
    @ArrayUnique((item: CreateOrderItemDto) => item.productId)
    @ValidateNested({ each: true })
    @Type(() => CreateOrderItemDto)
    items: CreateOrderItemDto[];

    @IsOptional()
    @IsString()
    @MaxLength(1000)
    notes?: string;

};