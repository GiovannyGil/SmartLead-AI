import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_VERSION } from '@smartlead/shared-constants';
import type {
  AppSettingsResponse,
  ProviderInfo,
  ScoringWeights,
} from '@smartlead/shared-types';
import { AppSettingsService } from '../../common/services/app-settings.service';
import { SearchesService } from '../searches/searches.service';

@Injectable()
export class SettingsService {
  constructor(
    private readonly settings: AppSettingsService,
    private readonly config: ConfigService,
    private readonly searches: SearchesService,
  ) {}

  async getSettings(): Promise<AppSettingsResponse> {
    const [scoring, providers, connectors] = await Promise.all([
      this.settings.getScoringWeights(),
      this.settings.getProviderFlags(),
      this.searches.connectors(),
    ]);
    const providerInfos: ProviderInfo[] = connectors.map((connector) => ({
      ...connector,
      enabled: providers[connector.id] !== false,
      configurable: true,
    }));
    return {
      scoring,
      providers,
      connectors: providerInfos,
      app: {
        version: APP_VERSION,
        nodeEnv: this.config.get<string>('NODE_ENV', 'development'),
        webUrl: this.config.get<string>('WEB_URL', 'http://localhost:3000'),
        workerUrl: this.config.get<string>('PYTHON_WORKER_URL', 'http://127.0.0.1:8000'),
        ollamaBaseUrl: this.config.get<string>(
          'OLLAMA_BASE_URL',
          'http://127.0.0.1:11434',
        ),
      },
    };
  }

  async updateScoring(
    input: Partial<ScoringWeights>,
  ): Promise<ScoringWeights> {
    return this.settings.updateScoringWeights(input);
  }

  async updateProviders(
    input: Record<string, boolean>,
  ): Promise<Record<string, boolean>> {
    return this.settings.updateProviderFlags(input);
  }
}
