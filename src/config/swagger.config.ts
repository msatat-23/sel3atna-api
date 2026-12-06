import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { NestExpressApplication } from "@nestjs/platform-express";
import { ConfigService } from '@nestjs/config';
import { SESSION_COOKIE } from '../session/session.config';
import { NextFunction, Request, Response } from 'express';
import { timingSafeEqual } from 'crypto';

export const setUpSwagger = (app: NestExpressApplication, config: ConfigService) => {

    const swaggerEmail = config.get<string>("SWAGGER_EMAIL")!;
    const swaggerPassword = config.get<string>("SWAGGER_PASSWORD")!;

    app.use("/api", basicAuth(swaggerEmail, swaggerPassword));

    const swaggerConfig = new DocumentBuilder()
        .setTitle('SEL3ATNA API')
        .setDescription('SEL3ATNA API DOCUMENTATION')
        .setVersion('1.0')
        .addTag('sel3atna')
        .addCookieAuth(SESSION_COOKIE, undefined, SESSION_COOKIE)
        .build();

    const documentFactory = () => SwaggerModule.createDocument(app, swaggerConfig);

    SwaggerModule.setup('api', app, documentFactory);

};




const basicAuth = (email: string, password: string) => {
    return (request: Request, response: Response, next: NextFunction) => {
        const header = request.headers.authorization;
        const encoded = header?.startsWith("Basic ") ? header.slice(6) : "";
        const decoded = encoded ? Buffer.from(encoded, "base64").toString("utf8") : "";
        const separator = decoded.indexOf(":");
        const givenEmail = separator >= 0 ? decoded.slice(0, separator) : "";
        const givenPassword = separator >= 0 ? decoded.slice(separator + 1) : "";

        if (!safeEqual(givenEmail, email) || !safeEqual(givenPassword, password)) {
            response.setHeader("WWW-Authenticate", 'Basic realm="Swagger"');
            response.status(401).send("Swagger login required");
            return;
        }

        next();
    };
};

const safeEqual = (left: string, right: string) => {
    const a = Buffer.from(left);
    const b = Buffer.from(right);
    if (a.length !== b.length) {
        return false;
    }
    return timingSafeEqual(a, b);
};
