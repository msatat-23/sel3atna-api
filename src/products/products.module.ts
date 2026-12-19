import { Module } from '@nestjs/common';
import { SupplierProductsController } from './supplier-products.controller';
import { ProductsService } from './products.service';
import { CatalogProductsController } from './catalog-products.controller';

@Module({
    controllers: [SupplierProductsController, CatalogProductsController],
    providers: [ProductsService],
})
export class ProductsModule { }