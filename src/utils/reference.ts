/** A link to another node: by `@id` and/or `url`, with a free `@type` (falls back to the caller's default). */
export type Reference = {
  type?: string;
  id?: string;
  name?: string;
  headline?: string;
  url?: string;
  position?: number;
};

export function buildReference(ref: Reference, defaultType: string) {
  return {
    '@type': ref.type ?? defaultType,
    ...(ref.id ? { '@id': ref.id } : {}),
    ...(ref.name ? { name: ref.name } : {}),
    ...(ref.headline ? { headline: ref.headline } : {}),
    ...(ref.url ? { url: ref.url } : {}),
    ...(ref.position !== undefined ? { position: ref.position } : {}),
  };
}

/** One reference stays an object, several become an array. */
export function buildReferences(value: Reference | Reference[], defaultType: string) {
  return Array.isArray(value)
    ? value.map((ref) => buildReference(ref, defaultType))
    : buildReference(value, defaultType);
}

/** Sets each of the given reference props that is present on `target`, typed with the default `@type` of its key. */
export function applyReferences(
  target: Record<string, any>,
  props: Record<string, any>,
  defaultTypes: Record<string, string>
) {
  for (const [key, defaultType] of Object.entries(defaultTypes)) {
    if (props[key]) target[key] = buildReferences(props[key], defaultType);
  }
}

export type PostalAddressInput = {
  streetAddress?: string;
  addressLocality: string;
  addressRegion?: string;
  postalCode?: string;
  addressCountry: string;
};

export function buildPostalAddress(address: PostalAddressInput) {
  return {
    '@type': 'PostalAddress' as const,
    ...(address.streetAddress && { streetAddress: address.streetAddress }),
    addressLocality: address.addressLocality,
    ...(address.addressRegion && { addressRegion: address.addressRegion }),
    ...(address.postalCode && { postalCode: address.postalCode }),
    addressCountry: address.addressCountry,
  };
}

export type ContactPointInput = {
  contactType: string;
  telephone?: string;
  email?: string;
  availableLanguage?: string | string[];
  areaServed?: string | string[];
};

export function buildContactPoint(cp: ContactPointInput) {
  return {
    '@type': 'ContactPoint' as const,
    contactType: cp.contactType,
    ...(cp.telephone && { telephone: cp.telephone }),
    ...(cp.email && { email: cp.email }),
    ...(cp.availableLanguage && { availableLanguage: cp.availableLanguage }),
    ...(cp.areaServed && { areaServed: cp.areaServed }),
  };
}

/** One contact point stays an object, several become an array. */
export function buildContactPoints(value: ContactPointInput | ContactPointInput[]) {
  return Array.isArray(value) ? value.map(buildContactPoint) : buildContactPoint(value);
}

export function buildLogo(url: string, width?: number, height?: number) {
  return {
    '@type': 'ImageObject' as const,
    url,
    ...(width && { width }),
    ...(height && { height }),
  };
}

/**
 * The `hasPart` value: references plus one paywalled `WebPageElement` per CSS selector
 * (Google "Paywalled content"). Several parts become an array, a single one stays an object.
 */
export function buildHasPart(references: unknown[] = [], paywalledSelector?: string | string[]) {
  const paywalled = paywalledSelector === undefined ? [] : [paywalledSelector].flat().map((cssSelector) => ({
    '@type': 'WebPageElement' as const,
    isAccessibleForFree: false,
    cssSelector,
  }));
  const parts = [...references, ...paywalled];
  if (parts.length === 0) return undefined;
  return references.length === 0 && parts.length === 1 ? parts[0] : parts;
}

/** Whether a JSON-LD node has a `hasPart` WebPageElement that marks a paywalled section by `cssSelector`. */
export function hasPaywalledPart(item: Record<string, any>): boolean {
  return [item.hasPart].flat().some((part) => part?.isAccessibleForFree === false && part?.cssSelector != null);
}

/** An area served: plain text, or a place (`Place` by default) with an optional `@id` and `url`. */
export type ServedArea = string | { type?: string; name: string; id?: string; url?: string };

function buildServedArea(area: ServedArea) {
  return typeof area === 'string' ? area : {
    '@type': area.type ?? 'Place',
    ...(area.id && { '@id': area.id }),
    name: area.name,
    ...(area.url && { url: area.url }),
  };
}

/** One area stays a single value, several become an array. */
export function buildServedAreas(value: ServedArea | ServedArea[]) {
  return Array.isArray(value) ? value.map(buildServedArea) : buildServedArea(value);
}

/** An image given as an object: its URL, details and license metadata (Google "Image metadata"). */
export type ImageInput = {
  url: string;
  width?: number;
  height?: number;
  format?: string;
  caption?: string;
  license?: string;
  acquireLicensePage?: string;
  creditText?: string;
  creator?: ImageCreator | ImageCreator[];
  copyrightNotice?: string;
};
type ImageCreator = { type?: 'Person' | 'Organization'; name: string; id?: string; url?: string };

const hasLicenseMetadata = (image: Omit<ImageInput, 'url'>) =>
  [image.license, image.acquireLicensePage, image.creditText, image.creator, image.copyrightNotice].some((value) => value !== undefined);

/** An ImageObject: a bare URL, or with details and license metadata, in which case `contentUrl` repeats the URL. */
export function buildImageObject(image: string | ImageInput) {
  if (typeof image === 'string') return { '@type': 'ImageObject' as const, url: image };
  return {
    '@type': 'ImageObject' as const,
    url: image.url,
    ...(hasLicenseMetadata(image) && { contentUrl: image.url }),
    ...(image.width && { width: image.width }),
    ...(image.height && { height: image.height }),
    ...(image.format && { encodingFormat: image.format }),
    ...(image.caption && { caption: image.caption }),
    ...(image.license && { license: image.license }),
    ...(image.acquireLicensePage && { acquireLicensePage: image.acquireLicensePage }),
    ...(image.creditText && { creditText: image.creditText }),
    ...(image.creator && { creator: buildReferences(image.creator, 'Person') }),
    ...(image.copyrightNotice && { copyrightNotice: image.copyrightNotice }),
  };
}

type ItemListInput = {
  id?: string;
  name?: string;
  itemListOrder?: 'Ascending' | 'Descending' | 'Unordered';
  items: Array<{ url?: string; name?: string; item?: Record<string, any>; reference?: Reference }>;
};

/** An ItemList: summary links, embedded nodes or references, numbered in the given order. */
export function buildItemList(list: ItemListInput) {
  return {
    '@type': 'ItemList' as const,
    ...(list.id && { '@id': list.id }),
    ...(list.name && { name: list.name }),
    ...(list.itemListOrder && { itemListOrder: `https://schema.org/ItemListOrder${list.itemListOrder}` }),
    numberOfItems: list.items.length,
    itemListElement: list.items.map((entry, index) => ({
      '@type': 'ListItem' as const,
      position: index + 1,
      ...(entry.url && { url: entry.url }),
      ...(entry.name && { name: entry.name }),
      ...(entry.item && { item: entry.item }),
      ...(entry.reference && { item: buildReference(entry.reference, 'Thing') }),
    })),
  };
}
