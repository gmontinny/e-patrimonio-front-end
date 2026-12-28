export interface LookupOption<T = unknown> {
  readonly id: string | number;
  readonly code?: string | number;
  readonly label: string;
  readonly subtitle?: string;
  readonly raw?: T;
}
