import { PartialType, PickType } from '@nestjs/mapped-types';
import { RegisterSupplierDto } from '../../auth/dto/register-supplier.dto';

export class UpdateSupplierProfileDto extends PartialType(
    PickType(RegisterSupplierDto,
        ['companyName', 'contactName', 'phone', 'address'] as const),
) { };