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
import type {
  AuthUser,
  ContactDto,
  PaginatedResponse,
} from '@smartlead/shared-types';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ContactsService } from './contacts.service';
import {
  ContactInputDto,
  ContactListQueryDto,
  UpdateContactDto,
} from './dto/contact.dto';

@ApiTags('contacts')
@Controller()
export class ContactsController {
  constructor(private readonly contacts: ContactsService) {}

  @Get('contacts')
  @ApiOperation({ summary: 'Lista contactos con verificación y exclusión' })
  list(
    @Query() query: ContactListQueryDto,
  ): Promise<PaginatedResponse<ContactDto>> {
    return this.contacts.list(query);
  }

  @Post('contacts')
  @Roles('ADMIN', 'ANALYST')
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: ContactInputDto,
  ): Promise<ContactDto> {
    return this.contacts.create(user.id, null, dto);
  }

  @Patch('contacts/:id')
  @Roles('ADMIN', 'ANALYST')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateContactDto,
  ): Promise<ContactDto> {
    return this.contacts.update(user.id, id, dto);
  }

  @Delete('contacts/:id')
  @Roles('ADMIN', 'ANALYST')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<{ ok: true }> {
    return this.contacts.remove(user.id, id);
  }

  @Get('businesses/:id/contacts')
  listByBusiness(@Param('id') id: string): Promise<ContactDto[]> {
    return this.contacts.listByBusiness(id);
  }

  @Post('businesses/:id/contacts')
  @Roles('ADMIN', 'ANALYST')
  createForBusiness(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: ContactInputDto,
  ): Promise<ContactDto> {
    return this.contacts.create(user.id, id, dto);
  }
}
