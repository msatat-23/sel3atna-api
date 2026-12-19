import {
    BadRequestException,
    Body,
    Controller,
    Delete,
    Get,
    Param,
    ParseUUIDPipe,
    Patch,
    Post,
    Put,
    Query,
    Req,
    UploadedFile,
    UseInterceptors
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { imageUpload } from '../common/uploads/image-upload';
import type { Request } from 'express';
import { UserType } from '../generated/prisma/client';
import { Auth } from '../auth/auth.decorator';
import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ListMyProductsDto } from './dto/list-my-products.dto';



@Auth(UserType.SUPPLIER)
@Controller('supplier/products')
export class SupplierProductsController {

    constructor(private readonly productsService: ProductsService) { }

    @Get()
    findMine(@Query() query: ListMyProductsDto, @Req() req: Request) {
        return this.productsService.findMine(req.session.auth!.id, query);
    };

    @Post()
    create(@Body() dto: CreateProductDto, @Req() req: Request) {
        return this.productsService.create(req.session.auth!.id, dto);
    };

    @Patch(':id')
    update(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() dto: UpdateProductDto,
        @Req() req: Request,
    ) {
        return this.productsService.update(req.session.auth!.id, id, dto);
    };

    @Put(':id/image')
    @UseInterceptors(FileInterceptor('image', imageUpload('products')))
    setImage(
        @Param('id') id: string,
        @UploadedFile() file: Express.Multer.File | undefined,
        @Req() req: Request,
    ) {
        if (!file) throw new BadRequestException('Image is required');
        return this.productsService.setImage(req.session.auth!.id, id, file.filename);
    };

    @Delete(':id/image')
    removeImage(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
        return this.productsService.removeImage(req.session.auth!.id, id);
    };

};