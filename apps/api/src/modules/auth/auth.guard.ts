import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { AuthUser } from '@smartlead/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { IS_PUBLIC_KEY } from '../../common/decorators/public.decorator';

export const SESSION_COOKIE_NAME = 'smartlead_session';
export const LOCAL_USER_EMAIL = 'local@smartlead.ai';

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

/**
 * Modo personal: no se exige inicio de sesión. Las solicitudes se ejecutan
 * como un usuario local con rol ADMIN creado automaticamente para conservar
 * la trazabilidad (auditoria, propietario de busquedas y propuestas).
 */
@Injectable()
export class AuthGuard implements CanActivate {
  private localUser: AuthUser | null = null;

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    request.user = await this.resolveLocalUser();
    return true;
  }

  private async resolveLocalUser(): Promise<AuthUser> {
    if (this.localUser) {
      return this.localUser;
    }

    const user = await this.prisma.user.upsert({
      where: { email: LOCAL_USER_EMAIL },
      update: { role: 'ADMIN', isActive: true },
      create: {
        email: LOCAL_USER_EMAIL,
        name: 'Uso personal',
        role: 'ADMIN',
        isActive: true,
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    this.localUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt.toISOString(),
    };
    return this.localUser;
  }
}
