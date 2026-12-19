import { IsNotEmpty, IsNumber, IsOptional, IsPositive, IsString, IsUUID, Max, MaxLength } from 'class-validator';

export class CreateProductDto {

    @IsUUID()
    categoryId: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(160)
    name: string;

    @IsOptional()
    @IsString()
    @MaxLength(2000)
    description?: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(80)
    unit: string;

    @IsNumber({ maxDecimalPlaces: 2 })
    @IsPositive()
    @Max(999_999_999_999)
    price: number;

    @IsNumber({ maxDecimalPlaces: 3 })
    @IsPositive()
    @Max(999_999_999)
    minOrderQuantity: number;

};