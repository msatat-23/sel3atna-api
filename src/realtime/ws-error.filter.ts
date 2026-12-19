import { ArgumentsHost, Catch, ExceptionFilter, Logger } from "@nestjs/common";
import { WsException } from "@nestjs/websockets";



@Catch()
export class WsErrorFilter implements ExceptionFilter {

    private readonly logger = new Logger(WsErrorFilter.name);

    catch(exception: unknown, host: ArgumentsHost) {

        const client = host.switchToWs().getClient<WebSocket>();

        let message = 'Internal error';

        if (exception instanceof WsException) {

            message = exception.message;

        } else {

            this.logger.error(exception);

        }

        client.send(JSON.stringify({ event: 'error', data: { message } }));

    };


};