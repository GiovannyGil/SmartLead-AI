import { Injectable } from '@nestjs/common';

export interface OllamaChatOptions {
  baseUrl: string;
  model: string;
  systemPrompt: string;
  userPrompt: string;
  temperature: number;
  maxTokens?: number | null;
  timeoutMs: number;
}

export interface OllamaChatResult {
  content: string;
  model: string;
  durationMs: number;
}

export interface OllamaTagsResult {
  available: boolean;
  installedModels: string[];
  detail: string;
}

@Injectable()
export class OllamaClient {
  async listModels(
    baseUrl: string,
    timeoutMs = 3000,
  ): Promise<OllamaTagsResult> {
    try {
      const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/api/tags`, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) {
        return {
          available: false,
          installedModels: [],
          detail: `Ollama respondió HTTP ${response.status}`,
        };
      }
      const payload = (await response.json()) as {
        models?: Array<{ name?: string; model?: string }>;
      };
      const installedModels = (payload.models ?? [])
        .map((model) => model.name ?? model.model)
        .filter((name): name is string => Boolean(name));
      return {
        available: true,
        installedModels,
        detail:
          installedModels.length > 0
            ? `${installedModels.length} modelo(s) instalado(s)`
            : 'Ollama activo sin modelos instalados',
      };
    } catch (error) {
      return {
        available: false,
        installedModels: [],
        detail:
          error instanceof Error && error.name === 'TimeoutError'
            ? 'Ollama no respondió dentro del tiempo esperado'
            : 'No se pudo conectar con Ollama en el servidor local',
      };
    }
  }

  async chat(options: OllamaChatOptions): Promise<OllamaChatResult> {
    const startedAt = performance.now();
    const baseUrl = options.baseUrl.replace(/\/+$/, '');
    const response = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({
        model: options.model,
        stream: false,
        format: 'json',
        messages: [
          { role: 'system', content: options.systemPrompt },
          { role: 'user', content: options.userPrompt },
        ],
        options: {
          temperature: options.temperature,
          ...(options.maxTokens ? { num_predict: options.maxTokens } : {}),
        },
      }),
      signal: AbortSignal.timeout(options.timeoutMs),
    });
    if (!response.ok) {
      let detail = '';
      try {
        const body = (await response.json()) as { error?: string };
        detail = body.error ?? '';
      } catch {
        // Cuerpo no JSON.
      }
      if (response.status === 404) {
        throw new Error(
          `El modelo "${options.model}" no está instalado en Ollama${
            detail ? ` (${detail})` : ''
          }`,
        );
      }
      throw new Error(
        `Ollama respondió HTTP ${response.status}${detail ? `: ${detail}` : ''}`,
      );
    }
    const payload = (await response.json()) as {
      message?: { content?: string };
      response?: string;
      model?: string;
    };
    const content = payload.message?.content ?? payload.response ?? '';
    if (!content.trim()) {
      throw new Error('Ollama devolvió una respuesta vacía');
    }
    return {
      content,
      model: payload.model ?? options.model,
      durationMs: Math.round(performance.now() - startedAt),
    };
  }
}

/** Extrae un objeto JSON de una respuesta de texto (admite bloques markdown). */
export function parseJsonObject(content: string): Record<string, unknown> {
  const cleaned = content
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  try {
    const parsed: unknown = JSON.parse(cleaned);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Intentar extraer el primer objeto.
  }
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try {
      const parsed: unknown = JSON.parse(cleaned.slice(start, end + 1));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // Sin JSON válido.
    }
  }
  throw new Error('La respuesta del modelo no es un JSON válido');
}
