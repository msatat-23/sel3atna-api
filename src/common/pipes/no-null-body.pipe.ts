import { ArgumentMetadata, BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

// @IsOptional() (also added by PartialType) accepts null, and a null reaches Prisma as a 500.
// No endpoint needs null in a body, so reject it once here, before ValidationPipe.
@Injectable()
export class NoNullBodyPipe implements PipeTransform {

    transform(value: unknown, metadata: ArgumentMetadata) {

        if (metadata.type !== 'body' || typeof value !== 'object' || value === null) return value;

        for (const [key, field] of Object.entries(value)) {
            if (field === null) throw new BadRequestException([`${key} must not be null`]);
        }

        return value;
    };

};