import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthUser, SuppressionDto } from '@smartlead/shared-types';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { SuppressionService } from './suppressions.service';
import {
  CreateSuppressionDto,
  SuppressionCheckBodyDto,
  SuppressionQueryDto,
} from './dto/suppression.dto';

@ApiTags('suppressions')
@Controller('suppressions')
export class SuppressionsController {
  constructor(private readonly suppressions: SuppressionService) {}

  @Get()
  list(@Query() query: SuppressionQueryDto): Promise<SuppressionDto[]> {
    return this.suppressions.list({
      type: query.type,
      includeReleased: query.includeReleased === 'true',
    });
  }

  @Post()
  @Roles('ADMIN', 'ANALYST')
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateSuppressionDto,
  ): Promise<SuppressionDto> {
    return this.suppressions.create(user.id, dto);
  }

  @Post('check')
  @ApiOperation({ summary: 'Comprueba si un contacto o negocio está excluido' })
  check(@Body() dto: SuppressionCheckBodyDto) {
    return this.suppressions.check(dto);
  }

  @Post(':id/release')
  @Roles('ADMIN')
  release(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<SuppressionDto> {
    return this.suppressions.release(user.id, id);
  }
}
