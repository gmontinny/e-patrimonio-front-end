import { DEFAULT_MAP_CONFIG, type EnvironmentConfig } from './environment.model';

const runtime = globalThis.window?.__EPATRIMONIO_CONFIG__;

export const environment: EnvironmentConfig = {
  production: false,
  apiUrl: runtime?.apiUrl ?? '/api/v1',
  appName: 'e-Patrimônio',
  institutionalName: 'Governo do Estado de Mato Grosso',
  defaultUf: 'MT',
  map: {
    ...DEFAULT_MAP_CONFIG,
    ...(runtime?.map ?? {}),
  },
};
