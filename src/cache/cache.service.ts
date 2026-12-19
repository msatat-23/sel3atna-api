import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { createClient } from 'redis';

const PREFIX = 'sel3atna:';
const COMMAND_TIMEOUT_MS = 300;
const VERSION_TTL_SECONDS = 24 * 60 * 60;
const LOG_EVERY_MS = 30_000;

@Injectable()
export class CacheService implements OnModuleInit, OnModuleDestroy {

    private readonly logger = new Logger(CacheService.name);
    private readonly client;
    private lastLogAt = 0;

    constructor(config: ConfigService) {

        this.client = createClient({
            url: config.get<string>('REDIS_URL'),
            disableOfflineQueue: true,
            socket: {
                connectTimeout: 300,
                reconnectStrategy: (retries) => Math.min(retries * 100, 2000),
            },
        });

        this.client.on('error', (error) => this.logError(error));

    };

    onModuleInit() {
        void this.client.connect().catch(() => { });
    };

    onModuleDestroy() {
        this.client.destroy();
    };

    async remember<T>(name: string, variant: string, ttlMs: number, load: () => Promise<T>)
        : Promise<T> {

        const version = await this.version(name);

        if (!version) return load();

        const key = `${PREFIX}${name}:${version}:${variant}`;

        const cached = await this.safely(() => this.client.get(key));

        if (typeof cached === 'string') {

            try {
                return JSON.parse(cached) as T;
            } catch {

            }

        }

        const value = await load();

        void this.safely(() => this.client.set(key, JSON.stringify(value), { PX: ttlMs }));

        return value;

    };

    async bump(name: string) {
        await this.safely(() => this.client.set(`${PREFIX}ver:${name}`, randomUUID(), { EX: VERSION_TTL_SECONDS }));
    };

    private async version(name: string) {

        const key = `${PREFIX}ver:${name}`;

        const current = await this.safely(() => this.client.get(key));

        if (current !== null) return current;

        await this.safely(() => this.client.set(key, randomUUID(), { NX: true, EX: VERSION_TTL_SECONDS }));

        return this.safely(() => this.client.get(key));

    };

    private async safely<T>(command: () => Promise<T>): Promise<T | undefined> {

        try {

            return await new Promise<T>((resolve, reject) => {

                const timer = setTimeout(() =>
                    reject(new Error('Redis command timed out')), COMMAND_TIMEOUT_MS);

                Promise.resolve().then(command).then(resolve, reject)
                    .finally(() => clearTimeout(timer));

            });

        } catch (error) {

            this.logError(error);

            return undefined;

        }

    };

    private logError(error: unknown) {

        const now = Date.now();
        if (now - this.lastLogAt < LOG_EVERY_MS) return;
        this.lastLogAt = now;

        this.logger.error(`Redis error: ${error instanceof Error ? error.message : String(error)}`);
    };

};