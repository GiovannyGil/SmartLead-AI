import { Module } from '@nestjs/common';
import { OfficialDataConnector } from './connectors/official-data.connector';
import { ManualConnector } from './connectors/manual.connector';
import { OpenStreetMapConnector } from './connectors/openstreetmap.connector';
import {
  SearchEngineConnector,
  SocialMediaConnector,
  WebDirectoryConnector,
} from './connectors/unavailable.connectors';
import { DiscoveryProcessor } from './discovery.processor';
import { DiscoveryQueueService } from './discovery-queue.service';
import { IngestionService } from './ingestion.service';
import { SearchesController } from './searches.controller';
import { SearchesService } from './searches.service';

@Module({
  controllers: [SearchesController],
  providers: [
    SearchesService,
    DiscoveryProcessor,
    DiscoveryQueueService,
    IngestionService,
    ManualConnector,
    OpenStreetMapConnector,
    OfficialDataConnector,
    WebDirectoryConnector,
    SearchEngineConnector,
    SocialMediaConnector,
  ],
  exports: [SearchesService, DiscoveryProcessor],
})
export class SearchesModule {}
