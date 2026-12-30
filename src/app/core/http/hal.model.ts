export interface HalLink {
  readonly href: string;
  readonly templated?: boolean;
  readonly title?: string;
}

export type HalLinks = Readonly<Record<string, HalLink | readonly HalLink[]>>;

export type HalResource<T> = T & {
  readonly _links?: HalLinks;
};

export interface HalPageMetadata {
  readonly size: number;
  readonly totalElements: number;
  readonly totalPages: number;
  readonly number: number;
}

export interface HalCollection<T> {
  readonly _embedded?: Readonly<Record<string, readonly HalResource<T>[]>>;
  readonly _links?: HalLinks;
  readonly page?: HalPageMetadata;
}

export type HalPagedCollection<T> = HalCollection<T> & {
  readonly page?: HalPageMetadata;
};

export interface HalPageResult<T> {
  readonly items: readonly HalResource<T>[];
  readonly page: HalPageMetadata;
  readonly links?: HalLinks;
}

export interface PageQueryParams {
  readonly page?: number;
  readonly size?: number;
  readonly sort?: string | null;
}

/**
 * Extrai itens e metadados de paginação de uma resposta Spring HATEOAS `PagedModel`,
 * preservando compatibilidade caso o endpoint retorne lista simples sem `page`.
 */
export function extractHalPage<T>(
  response: HalPagedCollection<T> | readonly T[] | null | undefined,
  embeddedKey?: string,
): HalPageResult<T> {
  const items = extractHalList<T>(response, embeddedKey);
  const rawPage =
    response && !Array.isArray(response) ? (response as HalPagedCollection<T>).page : undefined;
  const links =
    response && !Array.isArray(response) ? (response as HalPagedCollection<T>)._links : undefined;

  const page: HalPageMetadata = rawPage ?? {
    size: items.length || 20,
    totalElements: items.length,
    totalPages: items.length > 0 ? 1 : 0,
    number: 0,
  };

  return { items, page, links };
}

/**
 * Extrai a lista de itens de uma resposta HAL/HATEOAS (`CollectionModel`),
 * retornando array vazio quando `_embedded` estiver ausente.
 */
export function extractHalList<T>(
  response: HalCollection<T> | readonly T[] | null | undefined,
  embeddedKey?: string,
): readonly HalResource<T>[] {
  if (!response) {
    return [];
  }
  if (Array.isArray(response)) {
    return response as readonly HalResource<T>[];
  }
  const collection = response as HalCollection<T>;
  const embedded = collection._embedded;
  if (!embedded) {
    return [];
  }
  if (embeddedKey && Array.isArray(embedded[embeddedKey])) {
    return embedded[embeddedKey];
  }
  const firstList = Object.values(embedded).find((value) => Array.isArray(value));
  return firstList ?? [];
}

/**
 * Obtém o href de um link HATEOAS pelo nome da relação (`rel`).
 */
export function getHalHref(
  resource: { readonly _links?: HalLinks } | null | undefined,
  rel: string,
): string | null {
  const link = resource?._links?.[rel];
  if (!link) {
    return null;
  }
  if (Array.isArray(link)) {
    return link[0]?.href ?? null;
  }
  return (link as HalLink).href ?? null;
}
