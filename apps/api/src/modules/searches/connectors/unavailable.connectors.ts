import { Injectable } from '@nestjs/common';
import type { ConnectorInfo, DiscoveredBusiness } from '@smartlead/shared-types';
import type { ConnectorContext, DiscoveryConnector } from './connector.interface';

/**
 * Conectores declarados pero intencionalmente no disponibles. SmartLead AI no
 * realiza scraping de directorios, buscadores ni redes sociales sin API
 * oficial o autorizacion expresa, ni evade CAPTCHAs o controles de acceso.
 */
@Injectable()
export class WebDirectoryConnector implements DiscoveryConnector {
  readonly info: ConnectorInfo = {
    id: 'web-directory',
    name: 'Directorios comerciales web',
    description:
      'Integración con directorios que publiquen API oficial o autorización de uso.',
    sourceType: 'DIRECTORIES',
    available: false,
    reason:
      'No se realiza scraping de directorios. Se requiere API oficial o autorización expresa del proveedor.',
    attribution: null,
  };

  isAvailable() {
    return {
      available: false,
      reason: this.info.reason ?? 'No disponible',
    };
  }

  async search(_context: ConnectorContext): Promise<DiscoveredBusiness[]> {
    return [];
  }
}

@Injectable()
export class SearchEngineConnector implements DiscoveryConnector {
  readonly info: ConnectorInfo = {
    id: 'search-engine',
    name: 'Buscadores web',
    description: 'Integración con APIs de búsqueda autorizadas.',
    sourceType: 'SEARCH_ENGINE',
    available: false,
    reason:
      'No se automatizan búsquedas ni se raspan resultados de buscadores sin una API autorizada.',
    attribution: null,
  };

  isAvailable() {
    return {
      available: false,
      reason: this.info.reason ?? 'No disponible',
    };
  }

  async search(_context: ConnectorContext): Promise<DiscoveredBusiness[]> {
    return [];
  }
}

@Injectable()
export class SocialMediaConnector implements DiscoveryConnector {
  readonly info: ConnectorInfo = {
    id: 'social-media',
    name: 'Redes sociales (API oficial)',
    description:
      'Integración con APIs oficiales de redes sociales cuando exista autorización.',
    sourceType: 'SOCIAL_MEDIA',
    available: false,
    reason:
      'No se extrae información de Facebook, Instagram ni LinkedIn mediante scraping o automatización no autorizada.',
    attribution: null,
  };

  isAvailable() {
    return {
      available: false,
      reason: this.info.reason ?? 'No disponible',
    };
  }

  async search(_context: ConnectorContext): Promise<DiscoveredBusiness[]> {
    return [];
  }
}
