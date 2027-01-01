import { Injectable } from '@nestjs/common';
import type { ConnectorInfo, DiscoveredBusiness } from '@smartlead/shared-types';
import type { ConnectorContext, DiscoveryConnector } from './connector.interface';

/**
 * Conector de carga manual: interpreta lineas con formato
 * `Nombre | sitio | telefono | correo | ciudad` (los campos son opcionales
 * excepto el nombre). No consulta fuentes externas.
 */
@Injectable()
export class ManualConnector implements DiscoveryConnector {
  readonly info: ConnectorInfo = {
    id: 'manual',
    name: 'Carga manual',
    description:
      'Registra negocios escritos manualmente por el usuario, con trazabilidad de fuente.',
    sourceType: 'MANUAL',
    available: true,
    reason: null,
    attribution: null,
  };

  isAvailable(context: ConnectorContext) {
    const hasEntries = Boolean(context.filters.manualEntries?.trim());
    return {
      available: hasEntries,
      reason: hasEntries
        ? null
        : 'Agrega al menos una línea en "carga manual" para usar este conector',
    };
  }

  async search(context: ConnectorContext): Promise<DiscoveredBusiness[]> {
    const lines = (context.filters.manualEntries ?? '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, context.limit);
    const results: DiscoveredBusiness[] = [];
    let created = 0;
    for (const line of lines) {
      const [nameRaw, websiteRaw, phoneRaw, emailRaw, cityRaw] = line
        .split('|')
        .map((part) => part.trim());
      if (!nameRaw) continue;
      results.push({
        sourceType: 'MANUAL',
        provider: 'Carga manual',
        name: nameRaw,
        website: websiteRaw || null,
        phone: phoneRaw || null,
        email: emailRaw || null,
        city: cityRaw || context.filters.city || context.filters.municipality || null,
        department: context.filters.department || null,
        country: context.filters.country || 'Colombia',
        categoryName: null,
        notes: 'Registro suministrado manualmente por el usuario',
        usageRestrictions:
          'Dato ingresado manualmente. Verificar legitimidad y base legal antes de contactar.',
      });
      created += 1;
      if (created >= context.limit) break;
    }
    return results;
  }
}
