import {
  Injectable,
  Logger,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';
import { RedisService } from '../../database/redis.service';
import { DiscoveryProcessor } from './discovery.processor';

export const DISCOVERY_QUEUE_NAME = 'smartlead-discovery';

/**
 * Cola de descubrimiento con BullMQ cuando Redis esta disponible. Si Redis no
 * responde, ejecuta el procesamiento en segundo plano dentro del propio API
 * para que la funcionalidad siga siendo utilizable en local.
 */
@Injectable()
export class DiscoveryQueueService implements OnModuleDestroy {
  private readonly logger = new Logger(DiscoveryQueueService.name);
  private readonly redisUrl: string;
  private readonly concurrency: number;
  private queue: Queue | null = null;
  private worker: Worker | null = null;
  private connection: IORedis | null = null;
  private initializing: Promise<boolean> | null = null;

  constructor(
    config: ConfigService,
    private readonly redis: RedisService,
    private readonly processor: DiscoveryProcessor,
  ) {
    this.redisUrl = config.getOrThrow<string>('REDIS_URL');
    this.concurrency = config.get<number>('DISCOVERY_CONCURRENCY', 2);
  }

  async enqueue(executionId: string): Promise<'redis' | 'in-process'> {
    const ready = await this.ensureQueue();
    if (ready && this.queue) {
      try {
        await this.queue.add(
          'discover',
          { executionId },
          {
            jobId: executionId,
            attempts: 1,
            removeOnComplete: 200,
            removeOnFail: 200,
          },
        );
        return 'redis';
      } catch (error) {
        this.logger.warn(
          `No se pudo encolar en Redis, se ejecutará en proceso: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }
    setImmediate(() => {
      void this.processor.processExecution(executionId).catch((error: unknown) => {
        this.logger.error(
          `Fallo la ejecución en proceso ${executionId}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      });
    });
    return 'in-process';
  }

  private async ensureQueue(): Promise<boolean> {
    if (this.queue && this.worker) {
      return true;
    }
    if (this.initializing) {
      return this.initializing;
    }
    this.initializing = this.initQueue().finally(() => {
      this.initializing = null;
    });
    return this.initializing;
  }

  private async initQueue(): Promise<boolean> {
    try {
      await this.redis.ping(800);
    } catch {
      return false;
    }
    try {
      const connection = new IORedis(this.redisUrl, {
        maxRetriesPerRequest: null,
        enableReadyCheck: true,
      });
      connection.on('error', (error: Error) => {
        this.logger.debug(`Conexión BullMQ: ${error.message}`);
      });
      const queue = new Queue(DISCOVERY_QUEUE_NAME, { connection });
      const worker = new Worker(
        DISCOVERY_QUEUE_NAME,
        async (job) => {
          const executionId = (job.data as { executionId?: string }).executionId;
          if (executionId) {
            await this.processor.processExecution(executionId);
          }
        },
        { connection, concurrency: this.concurrency },
      );
      worker.on('failed', (job, error) => {
        this.logger.warn(
          `Job de descubrimiento ${job?.id ?? '?'} falló: ${error.message}`,
        );
      });
      this.connection = connection;
      this.queue = queue;
      this.worker = worker;
      return true;
    } catch (error) {
      this.logger.warn(
        `BullMQ no disponible, usando ejecución en proceso: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return false;
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close().catch(() => undefined);
    await this.queue?.close().catch(() => undefined);
    this.connection?.disconnect();
    this.worker = null;
    this.queue = null;
    this.connection = null;
  }
}
