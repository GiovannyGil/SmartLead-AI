import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import type {
  AuthSessionResponse,
  AuthSetupStatus,
  AuthUser,
} from '@smartlead/shared-types';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { RateLimit } from '../../common/decorators/rate-limit.decorator';
import { AuditService } from '../../common/services/audit.service';
import { AuthService } from './auth.service';
import { SESSION_COOKIE_NAME } from './auth.guard';
import { LoginDto, SetupAdminDto } from './dto/auth.dto';
import { TokenService } from './token.service';

const AUTH_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  private readonly secureCookies: boolean;

  constructor(
    private readonly authService: AuthService,
    private readonly tokens: TokenService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {
    this.secureCookies =
      this.config.get<string>('NODE_ENV', 'development') === 'production';
  }

  @Public()
  @Get('setup-status')
  @ApiOperation({ summary: 'Indica si hace falta crear el administrador inicial' })
  getSetupStatus(): Promise<AuthSetupStatus> {
    return this.authService.getSetupStatus();
  }

  @Public()
  @Post('setup')
  @RateLimit(10, AUTH_RATE_LIMIT_WINDOW_MS)
  @ApiOperation({ summary: 'Crea el administrador inicial si no existe ningun usuario' })
  async setup(
    @Body() dto: SetupAdminDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthSessionResponse> {
    const session = await this.authService.setupAdmin(dto);
    this.setSessionCookie(response, session.token);
    return session.response;
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @RateLimit(10, AUTH_RATE_LIMIT_WINDOW_MS)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthSessionResponse> {
    const session = await this.authService.login(dto);
    this.setSessionCookie(response, session.token);
    return session.response;
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ ok: boolean }> {
    response.setHeader('Set-Cookie', this.serializeCookie('', 0));
    await this.audit.log(user.id, 'auth.logout', 'User', user.id);
    return { ok: true };
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser): AuthUser {
    return user;
  }

  private setSessionCookie(response: Response, token: string): void {
    response.setHeader(
      'Set-Cookie',
      this.serializeCookie(token, this.tokens.expiresInSeconds),
    );
  }

  private serializeCookie(value: string, maxAgeSeconds: number): string {
    const parts = [
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(value)}`,
      'Path=/',
      'HttpOnly',
      'SameSite=Lax',
      `Max-Age=${maxAgeSeconds}`,
    ];
    if (this.secureCookies) {
      parts.push('Secure');
    }
    return parts.join('; ');
  }
}
