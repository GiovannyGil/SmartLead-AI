import { Injectable, Logger } from '@nestjs/common';
import type { ConnectorInfo, DiscoveredBusiness } from '@smartlead/shared-types';
import { safeFetch } from '../../../common/utils/url-safety';
import type { ConnectorContext, DiscoveryConnector } from './connector.interface';

interface NominatimPlace {
  place_id?: number | string;
  display_name?: string;
  lat?: string;
  lon?: string;
  category?: string;
  type?: string;
  address?: Record<string, string>;
  extratags?: Record<string, string>;
  boundingbox?: string[];
}

/**
 * Conector basado en la API publica de OpenStreetMap (Nominatim).
 * Respeta la politica de uso: User-Agent identificable, una consulta por
 * ejecucion y atribucion visible. No realiza scraping de directorios.
 */
@Injectable()
export class OpenStreetMapConnector implements DiscoveryConnector {
  private readonly logger = new Logger(OpenStreetMapConnector.name);

  readonly info: ConnectorInfo = {
    id: 'openstreetmap',
    name: 'OpenStreetMap (Nominatim)',
    description:
      'Busca lugares y negocios en datos abiertos de OpenStreetMap mediante su API publica Nominatim.',
    sourceType: 'OFFICIAL_API',
    available: true,
    reason: null,
    attribution: '© OpenStreetMap contributors, datos disponibles bajo ODbL',
  };

  isAvailable(context: ConnectorContext) {
    if (!context.config.enabled) {
      return {
        available: false,
        reason: 'Conector OpenStreetMap deshabilitado por configuración',
      };
    }
    return { available: true, reason: null };
  }

  async search(context: ConnectorContext): Promise<DiscoveredBusiness[]> {
    const { filters, limit, config } = context;
    const locationParts = [
      filters.municipality,
      filters.city,
      filters.department,
      filters.country ?? 'Colombia',
    ].filter(Boolean);
    const keyword =
      filters.keywords?.trim() ||
      filters.establishmentType?.trim() ||
      'negocio';
    const query = `${keyword} ${locationParts.join(', ')}`.trim();
    const url = new URL('/search', config.osmNominatimUrl);
    url.searchParams.set('q', query);
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('addressdetails', '1');
    url.searchParams.set('extratags', '1');
    url.searchParams.set('limit', String(Math.min(limit, 25)));

    try {
      const { response } = await safeFetch(url.toString(), {
        timeoutMs: 20_000,
        headers: {
          'user-agent': 'SmartLeadAI/0.2 (herramienta de prospeccion local)',
          accept: 'application/json',
        },
      });
      if (!response.ok) {
        throw new Error(`Nominatim respondió HTTP ${response.status}`);
      }
      const places = (await response.json()) as NominatimPlace[];
      if (!Array.isArray(places)) {
        return [];
      }
      return places
        .filter((place) => place.display_name || place.address)
        .map((place) => this.mapPlace(place, query))
        .filter((item): item is DiscoveredBusiness => Boolean(item));
    } catch (error) {
      this.logger.warn(
        `OpenStreetMap no disponible: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      throw error;
    }
  }

  private mapPlace(
    place: NominatimPlace,
    query: string,
  ): DiscoveredBusiness | null {
    const address = place.address ?? {};
    const name =
      place.extratags?.name ||
      address.shop ||
      address.amenity ||
      address.office ||
      address.tourism ||
      address.leisure ||
      (place.display_name ? place.display_name.split(',')[0]?.trim() : undefined);
    if (!name) {
      return null;
    }
    const city =
      address.city ||
      address.town ||
      address.village ||
      address.municipality ||
      address.county ||
      null;
    const lat = place.lat ? Number(place.lat) : null;
    const lon = place.lon ? Number(place.lon) : null;
    const addressLine = [
      address.house_number,
      address.road,
      address.neighbourhood,
    ]
      .filter(Boolean)
      .join(' ');
    const website =
      place.extratags?.website ||
      place.extratags?.['contact:website'] ||
      null;
    const phone =
      place.extratags?.phone ||
      place.extratags?.['contact:phone'] ||
      null;
    const email =
      place.extratags?.email || place.extratags?.['contact:email'] || null;
    const categoryName =
      place.extratags?.cuisine ||
      place.extratags?.shop ||
      place.extratags?.amenity ||
      place.extratags?.tourism ||
      place.extratags?.office ||
      null;

    return {
      externalId: place.place_id ? String(place.place_id) : undefined,
      sourceType: 'OFFICIAL_API',
      provider: 'OpenStreetMap Nominatim',
      sourceUrl: `https://www.openstreetmap.org/?mlat=${lat ?? ''}&mlon=${lon ?? ''}`,
      name,
      description: place.display_name ?? null,
      website,
      phone,
      email,
      addressLine: addressLine || null,
      city,
      department: address.state || address.region || null,
      country: address.country || 'Colombia',
      latitude: Number.isFinite(lat) ? lat : null,
      longitude: Number.isFinite(lon) ? lon : null,
      categoryName,
      rawData: JSON.parse(
        JSON.stringify({ nominatim: place, query }),
      ) as DiscoveredBusiness['rawData'],
      notes: `Consulta OpenStreetMap: ${query}`,
      usageRestrictions:
        'Datos abiertos de OpenStreetMap (ODbL), atribución requerida. Verificar el negocio y base legal antes de contactar.',
    };
  }
}
