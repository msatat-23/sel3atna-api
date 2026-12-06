import { applyDecorators, SetMetadata, UseGuards } from '@nestjs/common';
import { AdminRole, UserType } from '../generated/prisma/client';
import { AUTH_ROLE, AUTH_TYPE, AuthGuard } from './auth.guard';

export const Auth = (type: UserType, role?: AdminRole) =>
    applyDecorators(
        SetMetadata(AUTH_TYPE, type),
        SetMetadata(AUTH_ROLE, role),
        UseGuards(AuthGuard),
    );