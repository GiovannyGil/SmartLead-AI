import { Controller, Get } from '@nestjs/common';
import { Public } from './common/decorators/public.decorator';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  API_PREFIX,
  APP_DESCRIPTION,
  APP_NAME,
  APP_VERSION,
} from '@smartlead/shared-constants';

@ApiTags('app')
@Public()
@Controller()
export class AppController {
  @Get()
  @ApiOperation({ summary: 'Informacion basica del API' })
  @ApiOkResponse({ description: 'Nombre, version y rutas utiles del API' })
  getInfo(): {
    name: string;
    version: string;
    description: string;
    docs: string;
    health: string;
  } {
    return {
      name: APP_NAME,
      version: APP_VERSION,
      description: APP_DESCRIPTION,
      docs: '/docs',
      health: `/${API_PREFIX}/health`,
    };
  }
}
