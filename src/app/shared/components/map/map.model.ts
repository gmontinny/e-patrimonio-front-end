export interface GeoCoordinate {
  readonly latitude: number;
  readonly longitude: number;
}

export interface MapMarkerItem {
  readonly id: string | number;
  readonly latitude: number;
  readonly longitude: number;
  readonly title: string;
  readonly subtitle?: string;
  readonly color?: string;
  /** Quantidade agregada representada por este ponto (ex.: nº de bens no local). Padrão: 1. */
  readonly count?: number;
}

export interface MapRouteSegment {
  readonly origin: MapMarkerItem;
  readonly destination: MapMarkerItem;
  readonly label?: string;
}
