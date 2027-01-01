import { Module } from '@nestjs/common';
import { AiController, BusinessAiController } from './ai.controller';
import { AiService } from './ai.service';
import { OllamaClient } from './ollama.client';

@Module({
  controllers: [AiController, BusinessAiController],
  providers: [AiService, OllamaClient],
  exports: [AiService],
})
export class AiModule {}
