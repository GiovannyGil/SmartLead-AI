import { Module } from '@nestjs/common';
import { SearchesModule } from '../searches/searches.module';
import { SettingsController } from './settings.controller';
import { SettingsService } from './settings.service';

@Module({
  imports: [SearchesModule],
  controllers: [SettingsController],
  providers: [SettingsService],
})
export class SettingsModule {}
