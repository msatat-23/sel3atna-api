import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { UserType } from '../generated/prisma/client';
import { Auth } from '../auth/auth.decorator';
import { ProductsService } from './products.service';
import { CatalogProductsDto } from './dto/catalog-products.dto';

@Auth(UserType.SHOP)
@Controller('suppliers/:supplierId/products')
export class CatalogProductsController {

    constructor(private readonly productsService: ProductsService) { }

    @Get()
    findAll(
        @Param('supplierId', ParseUUIDPipe) supplierId: string,
        @Query() query: CatalogProductsDto,
    ) {
        return this.productsService.findForShop(supplierId, query);
    };

};