import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

/**
 * Registro de operaciones sensibles. Un fallo al escribir auditoria no debe
 * tumbar la operacion principal, pero si queda registrado en logs.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async log(
    actorId: string | null,
    action: string,
    entityType: string,
    entityId: string | null,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          actorId,
          action,
          entityType,
          entityId,
          metadata: metadata
            ? JSON.parse(JSON.stringify(metadata))
            : undefined,
        },
      });
    } catch (error) {
      this.logger.warn(
        `No se pudo registrar auditoria ${action} ${entityType}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }
}
