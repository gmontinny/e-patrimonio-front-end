export interface MapRuntimeConfig {
  readonly localStyleUrl: string;
  readonly fallbackStyleUrl: string;
  readonly localCatalogUrl: string;
  readonly localSourceName: string;
  readonly defaultCenter: readonly [number, number];
  readonly defaultZoom: number;
  readonly mtBounds: readonly [readonly [number, number], readonly [number, number]];
}

export interface EnvironmentConfig {
  readonly production: boolean;
  readonly apiUrl: string;
  readonly appName: string;
  readonly institutionalName: string;
  readonly defaultUf: string;
  readonly map: MapRuntimeConfig;
}

declare global {
  interface Window {
    __EPATRIMONIO_CONFIG__?: {
      apiUrl?: string;
      map?: Partial<MapRuntimeConfig>;
    };
  }
}

export const MT_GEO_BOUNDS: readonly [readonly [number, number], readonly [number, number]] = [
  [-61.64, -18.04],
  [-50.22, -7.35],
];

export const DEFAULT_MAP_CONFIG: MapRuntimeConfig = {
  localStyleUrl: '/assets/map/mt-local-style.json',
  fallbackStyleUrl: 'https://tiles.openfreemap.org/styles/liberty',
  localCatalogUrl: '/tiles/catalog',
  localSourceName: 'mato-grosso',
  defaultCenter: [-56.0979, -15.6014],
  defaultZoom: 12,
  mtBounds: MT_GEO_BOUNDS,
};
