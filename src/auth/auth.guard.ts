import {
    CanActivate,
    ExecutionContext,
    ForbiddenException,
    Injectable,
    UnauthorizedException
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { UserType, AdminRole } from '../generated/prisma/client';

export const AUTH_TYPE = 'authType';
export const AUTH_ROLE = 'authRole';

@Injectable()
export class AuthGuard implements CanActivate {

    constructor(
        private readonly reflector: Reflector,
        private readonly prisma: PrismaService,
    ) { }

    async canActivate(context: ExecutionContext) {

        const type = this.reflector.getAllAndOverride<UserType>(AUTH_TYPE, [
            context.getHandler(),
            context.getClass(),
        ]);

        const role = this.reflector.getAllAndOverride<AdminRole | undefined>(AUTH_ROLE, [
            context.getHandler(),
            context.getClass(),
        ]);

        const auth = context.switchToHttp().getRequest<Request>().session.auth;

        if (!auth || auth.type !== type) throw new UnauthorizedException();

        const query = { where: { id: auth.id }, select: { status: true } };

        const account =
            type === UserType.ADMIN
                ? await this.prisma.admin.findUnique({
                    where: { id: auth.id },
                    select: { status: true, role: true },
                })
                : type === UserType.SHOP ? await this.prisma.shop.findUnique(query)
                    : await this.prisma.supplier.findUnique(query);


        if (!account) throw new UnauthorizedException();

        if (account.status !== 'ACTIVE') {
            throw new ForbiddenException('Account is not active');
        }

        if (role && (!('role' in account) || account.role !== role)) {
            throw new ForbiddenException();
        }

        return true;
    };

};