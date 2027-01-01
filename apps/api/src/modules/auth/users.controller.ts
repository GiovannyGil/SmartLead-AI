import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '@smartlead/shared-types';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthService } from './auth.service';
import { CreateUserDto, UpdateUserDto } from './dto/auth.dto';

@ApiTags('users')
@Roles('ADMIN')
@Controller('users')
export class UsersController {
  constructor(private readonly authService: AuthService) {}

  @Get()
  @ApiOperation({ summary: 'Lista usuarios (solo administradores)' })
  list(): Promise<AuthUser[]> {
    return this.authService.listUsers();
  }

  @Post()
  @ApiOperation({ summary: 'Crea un usuario (solo administradores)' })
  create(
    @CurrentUser() actor: AuthUser,
    @Body() dto: CreateUserDto,
  ): Promise<AuthUser> {
    return this.authService.createUser(actor.id, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualiza rol, estado o clave de un usuario' })
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
  ): Promise<AuthUser> {
    return this.authService.updateUser(actor.id, id, dto);
  }
}
