import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { Pool } from "pg";
import { ConfigService } from "@nestjs/config";
import type { CookieOptions } from "express";

export const SESSION_COOKIE = 'sid';

const DAY_MS = 1000 * 60 * 60 * 24;

export const sessionCookieOptions = (config: ConfigService): CookieOptions =>
({
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    maxAge: config.get<number>("SESSION_MAX_AGE_DAYS", 7) * DAY_MS,
});


export function createSessionMiddleware(config: ConfigService) {

    const pool = new Pool({
        connectionString: config.getOrThrow<string>("DATABASE_URL"),
        max: 3
    });

    const PgStore = connectPgSimple(session);

    const sessionMiddleware = session({
        name: SESSION_COOKIE,
        secret: config.getOrThrow<string>("SESSION_SECRET"),
        resave: false,
        saveUninitialized: false,
        rolling: false,
        cookie: sessionCookieOptions(config),
        proxy: true,
        store: new PgStore({
            pool,
            tableName: 'sessions',
            pruneSessionInterval: 60 * 15
        })
    });

    return sessionMiddleware;

};