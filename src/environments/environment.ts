import type { EnvironmentConfig } from './environment.model';

export const environment: EnvironmentConfig = {
  production: true,
  apiUrl: globalThis.window?.__EPATRIMONIO_CONFIG__?.apiUrl ?? '/api/v1',
  appName: 'e-Patrimônio',
  institutionalName: 'Governo do Estado de Mato Grosso',
  defaultUf: 'MT',
};
