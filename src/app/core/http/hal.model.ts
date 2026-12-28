export interface HalLink {
  readonly href: string;
  readonly templated?: boolean;
  readonly title?: string;
}

export type HalLinks = Readonly<Record<string, HalLink | readonly HalLink[]>>;

export type HalResource<T> = T & {
  readonly _links?: HalLinks;
};

export interface HalCollection<T> {
  readonly _embedded?: Readonly<Record<string, readonly HalResource<T>[]>>;
  readonly _links?: HalLinks;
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
