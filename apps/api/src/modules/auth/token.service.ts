import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { UserRole } from '@smartlead/shared-constants';

export interface SessionTokenPayload {
  sub: string;
  email: string;
  name: string | null;
  role: UserRole;
  iat: number;
  exp: number;
}

function base64UrlEncode(value: string | Buffer): string {
  return Buffer.from(value)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(value: string): Buffer {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  return Buffer.from(padded, 'base64');
}

/**
 * Token de sesion firmado con HMAC-SHA256 (formato JWT HS256) sin dependencias
 * externas. Se transporta en una cookie httpOnly.
 */
@Injectable()
export class TokenService {
  private readonly secret: string;
  private readonly ttlSeconds: number;

  constructor(config: ConfigService) {
    this.secret = config.getOrThrow<string>('JWT_SECRET');
    this.ttlSeconds = Math.round(
      config.get<number>('SESSION_TTL_HOURS', 8) * 3600,
    );
  }

  get expiresInSeconds(): number {
    return this.ttlSeconds;
  }

  sign(user: {
    id: string;
    email: string;
    name: string | null;
    role: UserRole;
  }): { token: string; expiresAt: Date } {
    const now = Math.floor(Date.now() / 1000);
    const payload: SessionTokenPayload = {
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      iat: now,
      exp: now + this.ttlSeconds,
    };
    const header = base64UrlEncode(
      JSON.stringify({ alg: 'HS256', typ: 'JWT' }),
    );
    const body = base64UrlEncode(JSON.stringify(payload));
    const signature = this.signature(`${header}.${body}`);
    return {
      token: `${header}.${body}.${signature}`,
      expiresAt: new Date(payload.exp * 1000),
    };
  }

  verify(token: string): SessionTokenPayload {
    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new UnauthorizedException('Sesión no válida');
    }
    const [header, body, signature] = parts as [string, string, string];
    const expected = this.signature(`${header}.${body}`);
    const actualBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expected);
    if (
      actualBuffer.length !== expectedBuffer.length ||
      !timingSafeEqual(actualBuffer, expectedBuffer)
    ) {
      throw new UnauthorizedException('Sesión no válida');
    }
    try {
      const payload = JSON.parse(
        base64UrlDecode(body).toString('utf8'),
      ) as SessionTokenPayload;
      if (
        typeof payload.sub !== 'string' ||
        typeof payload.email !== 'string' ||
        typeof payload.exp !== 'number' ||
        typeof payload.role !== 'string'
      ) {
        throw new Error('Payload incompleto');
      }
      if (payload.exp <= Math.floor(Date.now() / 1000)) {
        throw new UnauthorizedException('La sesión expiró');
      }
      return payload;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new UnauthorizedException('Sesión no válida');
    }
  }

  private signature(data: string): string {
    return base64UrlEncode(
      createHmac('sha256', this.secret).update(data).digest(),
    );
  }
}
