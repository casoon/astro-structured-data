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

export function buildLogo(url: string) {
  return { '@type': 'ImageObject' as const, url };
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
