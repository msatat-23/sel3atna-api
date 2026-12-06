import 'express-session';
import { UserType } from '../generated/prisma/client';

declare module 'express-session' {
    interface SessionData {
        auth?: {
            type: UserType;
            id: string;
        };
    }
}