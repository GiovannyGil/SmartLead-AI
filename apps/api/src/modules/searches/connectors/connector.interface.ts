import type { ConnectorInfo, DiscoveredBusiness, SearchFilterInput } from '@smartlead/shared-types';

export interface ConnectorContext {
  filters: SearchFilterInput;
  limit: number;
  config: {
    enabled: boolean;
    officialDataUrl?: string | null;
    officialDataAttribution?: string | null;
    osmNominatimUrl: string;
    osmOverpassUrl: string;
  };
}

export interface DiscoveryConnector {
  readonly info: ConnectorInfo;
  /** Indica si el conector esta habilitado y configurado para esta ejecucion. */
  isAvailable(context: ConnectorContext): { available: boolean; reason?: string | null };
  search(context: ConnectorContext): Promise<DiscoveredBusiness[]>;
}
