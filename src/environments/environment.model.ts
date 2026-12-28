export interface EnvironmentConfig {
  readonly production: boolean;
  readonly apiUrl: string;
  readonly appName: string;
  readonly institutionalName: string;
  readonly defaultUf: string;
}

declare global {
  interface Window {
    __EPATRIMONIO_CONFIG__?: {
      apiUrl?: string;
    };
  }
}
