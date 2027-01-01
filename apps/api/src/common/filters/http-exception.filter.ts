import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { ApiErrorResponse } from '@smartlead/shared-types';

/**
 * Normaliza todas las respuestas de error del API a `ApiErrorResponse`.
 * En errores 500 no expone detalles internos al cliente.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();

    const isHttpException = exception instanceof HttpException;
    const statusCode = isHttpException
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;

    let message = 'Error interno del servidor';
    let error = 'InternalServerError';

    if (isHttpException) {
      const body = exception.getResponse();
      error = exception.name;
      if (typeof body === 'string') {
        message = body;
      } else if (body && typeof body === 'object') {
        const candidate = body as { message?: unknown; error?: unknown };
        if (Array.isArray(candidate.message)) {
          message = candidate.message.map(String).join(', ');
        } else if (typeof candidate.message === 'string') {
          message = candidate.message;
        }
        if (typeof candidate.error === 'string') {
          error = candidate.error;
        }
      }
    } else {
      this.logger.error(
        `${request.method} ${request.originalUrl ?? request.url} -> error no controlado`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const payload: ApiErrorResponse = {
      statusCode,
      message,
      error,
      timestamp: new Date().toISOString(),
      path: request.originalUrl ?? request.url,
    };

    response.status(statusCode).json(payload);
  }
}
