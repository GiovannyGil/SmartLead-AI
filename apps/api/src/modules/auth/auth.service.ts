import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../../common/services/audit.service';
import { PasswordService } from './password.service';
import { TokenService } from './token.service';
import type { AuthSessionResponse, AuthUser } from '@smartlead/shared-types';
import type {
  CreateUserDto,
  LoginDto,
  SetupAdminDto,
  UpdateUserDto,
} from './dto/auth.dto';

interface UserRecord {
  id: string;
  email: string;
  name: string | null;
  role: AuthUser['role'];
  isActive: boolean;
  createdAt: Date;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly tokens: TokenService,
    private readonly audit: AuditService,
  ) {}

  async getSetupStatus(): Promise<{ needsSetup: boolean }> {
    const count = await this.prisma.user.count();
    return { needsSetup: count === 0 };
  }

  async setupAdmin(
    dto: SetupAdminDto,
  ): Promise<{ response: AuthSessionResponse; token: string }> {
    const email = dto.email.trim().toLowerCase();
    const passwordHash = await this.passwords.hash(dto.password);
    const user = await this.prisma.$transaction(async (tx) => {
      const count = await tx.user.count();
      if (count > 0) {
        throw new ConflictException(
          'El administrador inicial ya fue creado. Inicia sesión.',
        );
      }
      return tx.user.create({
        data: {
          email,
          name: dto.name?.trim() || null,
          passwordHash,
          role: 'ADMIN',
        },
        select: this.userSelect(),
      });
    });
    await this.audit.log(user.id, 'auth.setup_admin', 'User', user.id, {
      email: user.email,
    });
    return this.signSession(user);
  }

  async login(
    dto: LoginDto,
  ): Promise<{ response: AuthSessionResponse; token: string }> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { ...this.userSelect(), passwordHash: true },
    });
    const valid = user
      ? await this.passwords.verify(dto.password, user.passwordHash)
      : false;
    if (!user || !valid || !user.isActive) {
      await this.audit.log(null, 'auth.login_failed', 'User', user?.id ?? null, {
        email,
      });
      throw new UnauthorizedException('Correo o contraseña incorrectos');
    }
    await this.audit.log(user.id, 'auth.login', 'User', user.id);
    return this.signSession(user);
  }

  async getCurrentUser(userId: string): Promise<AuthUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: this.userSelect(),
    });
    if (!user) {
      throw new UnauthorizedException('Usuario no encontrado');
    }
    return this.toAuthUser(user);
  }

  async listUsers(): Promise<AuthUser[]> {
    const users = await this.prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: this.userSelect(),
    });
    return users.map((user) => this.toAuthUser(user));
  }

  async createUser(
    actorId: string,
    dto: CreateUserDto,
  ): Promise<AuthUser> {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('Ya existe un usuario con ese correo');
    }
    const passwordHash = await this.passwords.hash(dto.password);
    const user = await this.prisma.user.create({
      data: {
        email,
        name: dto.name?.trim() || null,
        passwordHash,
        role: dto.role,
      },
      select: this.userSelect(),
    });
    await this.audit.log(actorId, 'user.created', 'User', user.id, {
      email,
      role: dto.role,
    });
    return this.toAuthUser(user);
  }

  async updateUser(
    actorId: string,
    userId: string,
    dto: UpdateUserDto,
  ): Promise<AuthUser> {
    const target = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!target) {
      throw new NotFoundException('Usuario no encontrado');
    }
    if (userId === actorId && (dto.isActive === false || (dto.role && dto.role !== 'ADMIN'))) {
      if (target.role === 'ADMIN') {
        throw new BadRequestException(
          'No puedes desactivar ni cambiar el rol de tu propia cuenta administradora',
        );
      }
    }
    const losesAdmin =
      target.role === 'ADMIN' &&
      target.isActive &&
      ((dto.role && dto.role !== 'ADMIN') || dto.isActive === false);
    if (losesAdmin) {
      const remaining = await this.prisma.user.count({
        where: { role: 'ADMIN', isActive: true, id: { not: userId } },
      });
      if (remaining === 0) {
        throw new BadRequestException(
          'Debe existir al menos un administrador activo',
        );
      }
    }
    const data: Record<string, unknown> = {};
    if (dto.name !== undefined) data.name = dto.name.trim() || null;
    if (dto.role !== undefined) data.role = dto.role;
    if (dto.isActive !== undefined) data.isActive = dto.isActive;
    if (dto.password) data.passwordHash = await this.passwords.hash(dto.password);
    const user = await this.prisma.user.update({
      where: { id: userId },
      data,
      select: this.userSelect(),
    });
    await this.audit.log(actorId, 'user.updated', 'User', user.id, {
      fields: Object.keys(data),
    });
    return this.toAuthUser(user);
  }

  // El token se adjunta fuera del contrato publico y el controlador lo mueve a cookie.
  private signSession(user: UserRecord): {
    response: AuthSessionResponse;
    token: string;
  } {
    const { token, expiresAt } = this.tokens.sign({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });
    return {
      token,
      response: {
        user: this.toAuthUser(user),
        expiresAt: expiresAt.toISOString(),
      },
    };
  }

  private toAuthUser(user: UserRecord): AuthUser {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt.toISOString(),
    };
  }

  private userSelect() {
    return {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      createdAt: true,
    } as const;
  }
}
