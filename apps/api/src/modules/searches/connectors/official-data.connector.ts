import { Injectable } from '@nestjs/common';
import type { ConnectorInfo, DiscoveredBusiness } from '@smartlead/shared-types';
import { normalizeText } from '../../../common/utils/normalization';
import { readResponseTextLimited, safeFetch } from '../../../common/utils/url-safety';
import type { ConnectorContext, DiscoveryConnector } from './connector.interface';

interface OfficialRecord {
  name?: string;
  nombre?: string;
  description?: string;
  descripcion?: string;
  website?: string;
  sitio_web?: string;
  phone?: string;
  telefono?: string;
  email?: string;
  correo?: string;
  address?: string;
  direccion?: string;
  city?: string;
  municipio?: string;
  department?: string;
  departamento?: string;
  country?: string;
  latitude?: number | string;
  longitude?: number | string;
  category?: string;
  categoria?: string;
  [key: string]: unknown;
}

/**
 * Conector para una fuente oficial JSON configurada por el administrador
 * (datos abiertos gubernamentales o camaras de comercio con URL autorizada).
 * Se descarga una sola vez por ejecucion y se filtra localmente.
 */
@Injectable()
export class OfficialDataConnector implements DiscoveryConnector {
  readonly info: ConnectorInfo = {
    id: 'official-data',
    name: 'Datos oficiales (JSON)',
    description:
      'Consulta una URL pública de datos abiertos en formato JSON configurada explícitamente por el administrador.',
    sourceType: 'OFFICIAL_API',
    available: false,
    reason:
      'Configura OFFICIAL_DATA_URL con una fuente oficial autorizada para habilitar este conector',
    attribution: null,
  };

  isAvailable(context: ConnectorContext) {
    if (!context.config.officialDataUrl) {
      return {
        available: false,
        reason:
          'Configura OFFICIAL_DATA_URL con una fuente oficial autorizada para habilitar este conector',
      };
    }
    return { available: true, reason: null };
  }

  async search(context: ConnectorContext): Promise<DiscoveredBusiness[]> {
    const url = context.config.officialDataUrl;
    if (!url) return [];
    const { response, finalUrl } = await safeFetch(url, {
      timeoutMs: 20_000,
      headers: { accept: 'application/json' },
    });
    if (!response.ok) {
      throw new Error(`La fuente oficial respondió HTTP ${response.status}`);
    }
    const text = await readResponseTextLimited(response, 5_000_000);
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error('La fuente oficial no devolvió JSON válido');
    }
    const records = this.extractRecords(parsed);
    const { filters } = context;
    const keywords = filters.keywords?.trim().toLowerCase();
    const cityFilter = (filters.city ?? filters.municipality ?? '')
      .trim()
      .toLowerCase();
    const departmentFilter = (filters.department ?? '').trim().toLowerCase();

    return records
      .map((record) => this.mapRecord(record, finalUrl, context))
      .filter((item): item is DiscoveredBusiness => Boolean(item))
      .filter((item) => {
        if (
          cityFilter &&
          !normalizeText(item.city ?? '').includes(normalizeText(cityFilter))
        ) {
          return false;
        }
        if (
          departmentFilter &&
          !normalizeText(item.department ?? '').includes(
            normalizeText(departmentFilter),
          )
        ) {
          return false;
        }
        if (
          keywords &&
          !normalizeText(
            `${item.name} ${item.description ?? ''} ${item.categoryName ?? ''}`,
          ).includes(normalizeText(keywords))
        ) {
          return false;
        }
        return true;
      })
      .slice(0, context.limit);
  }

  private extractRecords(parsed: unknown): OfficialRecord[] {
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (item): item is OfficialRecord =>
          typeof item === 'object' && item !== null,
      );
    }
    if (parsed && typeof parsed === 'object') {
      const candidate = parsed as Record<string, unknown>;
      for (const key of ['data', 'results', 'items', 'records', 'negocios']) {
        if (Array.isArray(candidate[key])) {
          return (candidate[key] as unknown[]).filter(
            (item): item is OfficialRecord =>
              typeof item === 'object' && item !== null,
          );
        }
      }
    }
    return [];
  }

  private mapRecord(
    record: OfficialRecord,
    sourceUrl: string,
    context: ConnectorContext,
  ): DiscoveredBusiness | null {
    const name = String(record.name ?? record.nombre ?? '').trim();
    if (!name) return null;
    const website = this.toStringOrNull(record.website ?? record.sitio_web);
    const phone = this.toStringOrNull(record.phone ?? record.telefono);
    const email = this.toStringOrNull(record.email ?? record.correo);
    const addressLine = this.toStringOrNull(record.address ?? record.direccion);
    const city = this.toStringOrNull(record.city ?? record.municipio);
    const department = this.toStringOrNull(
      record.department ?? record.departamento,
    );
    const country = this.toStringOrNull(record.country) ?? 'Colombia';
    const latitude = Number(record.latitude);
    const longitude = Number(record.longitude);
    const categoryName = this.toStringOrNull(
      record.category ?? record.categoria,
    );
    return {
      sourceType: 'OFFICIAL_API',
      provider: 'Datos oficiales',
      sourceUrl,
      name,
      description: this.toStringOrNull(record.description ?? record.descripcion),
      website,
      phone,
      email,
      addressLine,
      city,
      department,
      country,
      latitude: Number.isFinite(latitude) ? latitude : null,
      longitude: Number.isFinite(longitude) ? longitude : null,
      categoryName,
      rawData: JSON.parse(JSON.stringify(record)) as DiscoveredBusiness['rawData'],
      notes: 'Registro proveniente de fuente oficial configurada',
      usageRestrictions:
        context.config.officialDataAttribution ||
        'Fuente oficial autorizada. Respetar condiciones de uso y normativa de datos personales.',
    };
  }

  private toStringOrNull(value: unknown): string | null {
    if (value === undefined || value === null) return null;
    const text = String(value).trim();
    return text ? text : null;
  }
}
