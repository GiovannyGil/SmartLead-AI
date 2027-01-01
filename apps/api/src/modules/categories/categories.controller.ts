import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { BusinessCategoryDto } from '@smartlead/shared-types';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { CategoriesService } from './categories.service';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';

@ApiTags('categories')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  @ApiOperation({ summary: 'Lista categorías comerciales configurables' })
  list(@Query('includeInactive') includeInactive?: string): Promise<BusinessCategoryDto[]> {
    return this.categoriesService.list(includeInactive === 'true');
  }

  @Post()
  @Roles('ADMIN', 'ANALYST')
  create(
    @CurrentUser() user: { id: string },
    @Body() dto: CreateCategoryDto,
  ): Promise<BusinessCategoryDto> {
    return this.categoriesService.create(user.id, dto);
  }

  @Patch(':id')
  @Roles('ADMIN', 'ANALYST')
  update(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @Body() dto: UpdateCategoryDto,
  ): Promise<BusinessCategoryDto> {
    return this.categoriesService.update(user.id, id, dto);
  }

  @Delete(':id')
  @Roles('ADMIN')
  remove(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
  ): Promise<{ ok: true }> {
    return this.categoriesService.remove(user.id, id);
  }
}
