import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { isOriginAllowed, parseOrigins } from '../origins';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

// CSRF protection: SameSite=None sends the session cookie from any site,
// so a state-changing request must come from one of our own origins.
@Injectable()
export class OriginGuard implements CanActivate {

    private readonly allowedOrigins: string[];

    constructor(config: ConfigService) {
        this.allowedOrigins = parseOrigins(config.getOrThrow<string>('CORS_ORIGINS'));
    };

    canActivate(context: ExecutionContext) {

        if (context.getType() !== 'http') return true;

        const req = context.switchToHttp().getRequest<Request>();

        if (!MUTATING_METHODS.has(req.method)) return true;

        if (!isOriginAllowed(req.headers.origin, this.allowedOrigins)) {
            throw new ForbiddenException('Origin not allowed');
        }

        return true;
    };

};