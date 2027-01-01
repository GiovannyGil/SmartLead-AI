import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

/**
 * Conexion Redis perezosa y recuperable. Se usara tambien como base para
 * BullMQ en la Fase 3; por ahora expone un ping para /health.
 */
@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly url: string;
  private client: Redis | null = null;

  constructor(config: ConfigService) {
    this.url = config.getOrThrow<string>('REDIS_URL');
  }

  async ping(timeoutMs: number): Promise<string> {
    try {
      if (
        !this.client ||
        this.client.status === 'end' ||
        this.client.status === 'close'
      ) {
        this.client = this.createClient(timeoutMs);
      }
      if (this.client.status === 'wait') {
        await this.client.connect();
      }
      return await this.client.ping();
    } catch (error) {
      this.client?.disconnect();
      this.client = null;
      throw error;
    }
  }

  onModuleDestroy(): void {
    this.client?.disconnect();
    this.client = null;
  }

  private createClient(connectTimeout: number): Redis {
    const client = new Redis(this.url, {
      lazyConnect: true,
      connectTimeout,
      maxRetriesPerRequest: 0,
      retryStrategy: () => null,
      enableOfflineQueue: false,
    });
    client.on('error', (error: Error) => {
      this.logger.debug(`Redis no disponible: ${error.message}`);
    });
    return client;
  }
}
