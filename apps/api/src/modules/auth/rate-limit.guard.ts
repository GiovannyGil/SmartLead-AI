import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import {
  RATE_LIMIT_KEY,
  type RateLimitOptions,
} from '../../common/decorators/rate-limit.decorator';
import type { AuthenticatedRequest } from './auth.guard';

interface Bucket {
  count: number;
  resetAt: number;
}

/**
 * Limite de solicitudes en memoria por usuario/IP. Adecuado para la instancia
 * local; en despliegue multi-instancia debe sustituirse por un almacen compartido.
 */
@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly buckets = new Map<string, Bucket>();
  private readonly defaultLimit: number;

  constructor(
    private readonly reflector: Reflector,
    config: ConfigService,
  ) {
    this.defaultLimit = config.get<number>('RATE_LIMIT_PER_MINUTE', 300);
  }

  canActivate(context: ExecutionContext): boolean {
    const override = this.reflector.getAllAndOverride<RateLimitOptions>(
      RATE_LIMIT_KEY,
      [context.getHandler(), context.getClass()],
    );
    const limit = override?.limit ?? this.defaultLimit;
    const windowMs = override?.windowMs ?? 60_000;
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const ip =
      request.ip ||
      request.socket.remoteAddress ||
      'desconocido';
    const key = `${request.user?.id ?? ip}:${request.route?.path ?? request.path}`;
    const now = Date.now();
    const existing = this.buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      this.buckets.set(key, { count: 1, resetAt: now + windowMs });
      this.cleanup(now);
      return true;
    }
    existing.count += 1;
    if (existing.count > limit) {
      const retryAfter = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      const response = context.switchToHttp().getResponse<Response>();
      response.setHeader('Retry-After', String(retryAfter));
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          message: 'Demasiadas solicitudes. Intenta de nuevo más tarde.',
          error: 'TooManyRequests',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    return true;
  }

  private cleanup(now: number): void {
    if (this.buckets.size < 2000) {
      return;
    }
    for (const [key, bucket] of this.buckets) {
      if (bucket.resetAt <= now) {
        this.buckets.delete(key);
      }
    }
  }
}
