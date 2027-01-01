import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ScoreResult, ScoringWeights } from '@smartlead/shared-types';

export interface PresenceInspectionResult {
  inspectedUrl: string;
  reachable: boolean | null;
  httpsEnabled: boolean | null;
  responsive: boolean | null;
  mobileFriendly: boolean | null;
  hasContactInfo: boolean | null;
  hasForms: boolean | null;
  hasCatalog: boolean | null;
  hasOnlineMenu: boolean | null;
  hasReservations: boolean | null;
  hasOnlineOrders: boolean | null;
  performanceScore: number | null;
  accessibilityScore: number | null;
  detectedTechnologies: string[];
  evidence: Record<string, unknown>;
}

export interface ScoreRequest {
  business: {
    name: string;
    description?: string | null;
    website?: string | null;
    categoryName?: string | null;
    city?: string | null;
    department?: string | null;
    sourcesCount: number;
    hasLocation: boolean;
    hasCategory: boolean;
  };
  opportunities: Array<{
    title: string;
    evidence: string;
    suggestedService: string;
    confidence: 'LOW' | 'MEDIUM' | 'HIGH';
  }>;
  digitalPresence: {
    present: boolean;
    reachable?: boolean | null;
    httpsEnabled?: boolean | null;
    responsive?: boolean | null;
    mobileFriendly?: boolean | null;
    hasContactInfo?: boolean | null;
    hasForms?: boolean | null;
    hasCatalog?: boolean | null;
    hasOnlineMenu?: boolean | null;
    hasReservations?: boolean | null;
    hasOnlineOrders?: boolean | null;
    performanceScore?: number | null;
    accessibilityScore?: number | null;
  };
  contacts: Array<{
    hasEmail: boolean;
    hasPhone: boolean;
    verified: boolean;
    suppressed: boolean;
  }>;
  analysesCount: number;
  weights: ScoringWeights;
}

/** Cliente HTTP interno hacia el worker Python (FastAPI). */
@Injectable()
export class WorkerClientService {
  private readonly baseUrl: string;

  constructor(config: ConfigService) {
    this.baseUrl = config
      .getOrThrow<string>('PYTHON_WORKER_URL')
      .replace(/\/+$/, '');
  }

  async inspectPresence(url: string): Promise<PresenceInspectionResult> {
    return this.request<PresenceInspectionResult>(
      '/analysis/digital-presence',
      { url },
      45_000,
    );
  }

  async score(payload: ScoreRequest): Promise<ScoreResult> {
    return this.request<ScoreResult>('/scoring/score', payload, 15_000);
  }

  async checkHealth(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/health`, {
        signal: AbortSignal.timeout(2_000),
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  private async request<T>(
    path: string,
    body: unknown,
    timeoutMs: number,
  ): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'TimeoutError') {
        throw new BadGatewayException(
          'El servicio de análisis no respondió dentro del tiempo esperado',
        );
      }
      throw new ServiceUnavailableException(
        'El servicio de análisis Python no está disponible. Inicia el worker con pnpm dev:worker.',
      );
    }

    if (!response.ok) {
      const detail = await this.extractError(response);
      if (response.status >= 500) {
        throw new BadGatewayException(
          detail || 'El servicio de análisis devolvió un error interno',
        );
      }
      throw new BadGatewayException(
        detail || `El servicio de análisis respondió HTTP ${response.status}`,
      );
    }
    try {
      return (await response.json()) as T;
    } catch {
      throw new BadGatewayException(
        'El servicio de análisis devolvió una respuesta no válida',
      );
    }
  }

  private async extractError(response: Response): Promise<string> {
    try {
      const payload = (await response.json()) as {
        detail?: string | Array<{ msg?: string }>;
      };
      if (typeof payload.detail === 'string') {
        return payload.detail;
      }
      if (Array.isArray(payload.detail)) {
        return payload.detail
          .map((item) => item.msg)
          .filter(Boolean)
          .join('; ');
      }
    } catch {
      // Sin cuerpo JSON legible.
    }
    return '';
  }
}
