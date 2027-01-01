import { Global, Module } from '@nestjs/common';
import { AppSettingsService } from './services/app-settings.service';
import { AuditService } from './services/audit.service';
import { DeduplicationService } from './services/deduplication.service';
import { WorkerClientService } from './services/worker-client.service';

@Global()
@Module({
  providers: [
    AuditService,
    AppSettingsService,
    DeduplicationService,
    WorkerClientService,
  ],
  exports: [
    AuditService,
    AppSettingsService,
    DeduplicationService,
    WorkerClientService,
  ],
})
export class CommonModule {}
