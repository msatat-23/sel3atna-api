import { ArrayMaxSize, ArrayUnique, IsArray, IsUUID } from 'class-validator';

export class SetSupplierCategoriesDto {

    @IsArray()
    @ArrayUnique()
    @ArrayMaxSize(50)
    @IsUUID('all', { each: true })
    categoryIds: string[];

};