import { IncomingMessage, ServerResponse } from 'http';
import type { Request, Response } from 'express';
import type { WebSocket } from 'ws';
import { isUUID } from 'class-validator';
import { UseFilters } from '@nestjs/common';
import {
    ConnectedSocket,
    MessageBody,
    OnGatewayConnection,
    OnGatewayDisconnect,
    SubscribeMessage,
    WebSocketGateway,
    WsException,
} from '@nestjs/websockets';
import { PrismaService } from '../prisma/prisma.service';
import { OrderStatus, Prisma, SenderType, UserType } from '../generated/prisma/client';
import { createSessionMiddleware } from '../session/session.config';
import { WsErrorFilter } from './ws-error.filter';
import { MESSAGE_SELECT } from '../messages/messages.service';
import { ConfigService } from '@nestjs/config';
import { isOriginAllowed, parseOrigins } from '../common/origins';

type SessionMiddleware = ReturnType<typeof createSessionMiddleware>;

type WsAuth = { type: UserType; id: string };

const MAX_BODY_LENGTH = 4000;
const RATE_LIMIT_MAX = 10;
const RATE_LIMIT_WINDOW_MS = 10_000;


@UseFilters(WsErrorFilter)
@WebSocketGateway({ path: '/ws' })
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {

    private sessionMiddleware!: SessionMiddleware;

    private readonly clients = new WeakMap<WebSocket, WsAuth>();

    private readonly rooms = new Map<string, Set<WebSocket>>();

    private readonly rates = new WeakMap<WebSocket, { start: number; count: number }>();

    private readonly allowedOrigins: string[];

    constructor(
        private readonly prisma: PrismaService,
        config: ConfigService,
    ) {
        this.allowedOrigins = parseOrigins(config.get<string>('CORS_ORIGINS')!);
    };

    useSession(middleware: SessionMiddleware) {
        this.sessionMiddleware = middleware;
    };

    async handleConnection(client: WebSocket, req: IncomingMessage) {

        try {

            // Cross-site WebSocket hijacking: SameSite=None sends the cookie from any site,
            // so check which page opened the socket before touching the session.
            if (!isOriginAllowed(req.headers.origin, this.allowedOrigins)) {
                client.close(4403, 'Origin not allowed');
                return;
            }

            const auth = await this.readSession(req);

            if (!auth) {
                client.close(4401, 'Unauthorized');
                return;
            }

            if (auth.type === UserType.ADMIN) {
                client.close(4403, 'Forbidden');
                return;
            }

            const query = { where: { id: auth.id }, select: { status: true } };

            const account = auth.type === UserType.SHOP
                ? await this.prisma.shop.findUnique(query)
                : await this.prisma.supplier.findUnique(query);

            if (!account) {
                client.close(4401, 'Unauthorized');
                return;
            }

            if (account.status !== 'ACTIVE') {
                client.close(4403, 'Account is not active');
                return;
            }

            this.clients.set(client, auth);

            client.send(JSON.stringify({ event: 'ready', data: { type: auth.type } }));

        } catch {

            client.close(1011, 'Internal error');

        }
    };

    handleDisconnect(client: WebSocket) {

        for (const [orderId, members] of this.rooms) {

            members.delete(client);

            if (members.size === 0) this.rooms.delete(orderId);

        }

    };

    @SubscribeMessage('order:join')
    async joinOrder(
        @ConnectedSocket() client: WebSocket,
        @MessageBody() body: { orderId?: unknown } | undefined,
    ) {
        const orderId = body?.orderId;

        if (typeof orderId !== 'string' || !isUUID(orderId)) {
            throw new WsException('Invalid orderId');
        }

        const auth = this.clients.get(client);

        if (!auth) throw new WsException('Not ready');

        const order = await this.findMemberOrder(auth, orderId);

        if (!order) throw new WsException('Order not found');

        if (client.readyState !== client.OPEN) return;

        let members = this.rooms.get(orderId);

        if (!members) {
            members = new Set();
            this.rooms.set(orderId, members);
        }

        members.add(client);

        return { event: 'order:joined', data: { orderId } };
    };

    @SubscribeMessage('message:send')
    async sendMessage(
        @ConnectedSocket() client: WebSocket,
        @MessageBody() data: { orderId?: unknown; body?: unknown } | undefined) {

        const auth = this.requireAuth(client);

        if (this.isRateLimited(client)) throw new WsException('Too many messages');

        const orderId = this.parseOrderId(data?.orderId);

        const text = typeof data?.body === 'string' ? data.body.trim() : '';

        if (!text) throw new WsException('Message body is required');

        if (text.length > MAX_BODY_LENGTH) throw new WsException('Message is too long');

        if (!this.rooms.get(orderId)?.has(client)) throw new WsException('Join the order first');

        const order = await this.findMemberOrder(auth, orderId);

        if (!order) throw new WsException('Order not found');

        if (order.status !== OrderStatus.NEW) throw new WsException('Order is closed');

        const message = await this.prisma.message.create({
            data: {
                orderId,
                senderType: auth.type === UserType.SHOP ? SenderType.SHOP : SenderType.SUPPLIER,
                body: text,
            },
            select: MESSAGE_SELECT,
        });

        this.broadcast(orderId, 'message:new', { orderId, ...message });

    };

    notifyOrderUpdated(orderId: string, status: OrderStatus, updatedAt: Date) {
        this.broadcast(orderId, 'order:updated', { orderId, status, updatedAt });
    };

    private broadcast(orderId: string, event: string, data: object) {

        const frame = JSON.stringify({ event, data });

        for (const member of this.rooms.get(orderId) ?? []) {
            if (member.readyState === member.OPEN) member.send(frame);
        }

    };

    private findMemberOrder(auth: WsAuth, orderId: string) {

        const where: Prisma.OrderWhereInput = auth.type === UserType.SHOP
            ? { id: orderId, shop: { id: auth.id, status: 'ACTIVE' } }
            : { id: orderId, supplier: { id: auth.id, status: 'ACTIVE' } };

        return this.prisma.order.findFirst({ where, select: { id: true, status: true } });

    };

    private requireAuth(client: WebSocket) {

        const auth = this.clients.get(client);

        if (!auth) throw new WsException('Not ready');

        return auth;

    };

    private parseOrderId(value: unknown) {

        if (typeof value !== 'string' || !isUUID(value)) {
            throw new WsException('Invalid orderId');
        }

        return value;

    };

    private isRateLimited(client: WebSocket) {
        const now = Date.now();
        const entry = this.rates.get(client);

        if (!entry || now - entry.start >= RATE_LIMIT_WINDOW_MS) {
            this.rates.set(client, { start: now, count: 1 });
            return false;
        }

        entry.count++;

        return entry.count > RATE_LIMIT_MAX;
    };

    private readSession(req: IncomingMessage) {

        return new Promise<WsAuth | undefined>((resolve, reject) => {

            const request = req as Request;

            const response = new ServerResponse(req) as Response;

            this.sessionMiddleware(request, response, (err?: unknown) => {

                if (err) reject(err);

                else resolve(request.session?.auth);

            });
        });
    };

};