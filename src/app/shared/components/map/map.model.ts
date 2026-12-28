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
}

export interface MapRouteSegment {
  readonly origin: MapMarkerItem;
  readonly destination: MapMarkerItem;
  readonly label?: string;
}
