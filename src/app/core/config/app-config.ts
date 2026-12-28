import { InjectionToken } from '@angular/core';
import { environment } from '../../../environments/environment';
import type { MapRuntimeConfig } from '../../../environments/environment.model';

export const API_URL = new InjectionToken<string>('API_URL', {
  providedIn: 'root',
  factory: () => environment.apiUrl,
});

export const MAP_CONFIG = new InjectionToken<MapRuntimeConfig>('MAP_CONFIG', {
  providedIn: 'root',
  factory: () => environment.map,
});
