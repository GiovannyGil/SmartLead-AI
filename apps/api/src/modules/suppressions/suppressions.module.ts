import { Module } from '@nestjs/common';
import { SuppressionsController } from './suppressions.controller';
import { SuppressionService } from './suppressions.service';

@Module({
  controllers: [SuppressionsController],
  providers: [SuppressionService],
  exports: [SuppressionService],
})
export class SuppressionsModule {}
