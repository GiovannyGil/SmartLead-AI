import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import {
  BusinessProposalsController,
  ProposalsController,
} from './proposals.controller';
import { ProposalsService } from './proposals.service';

@Module({
  imports: [AiModule],
  controllers: [ProposalsController, BusinessProposalsController],
  providers: [ProposalsService],
  exports: [ProposalsService],
})
export class ProposalsModule {}
