import type { Thing } from 'schema-dts';

/** Page-level hints an item may carry; they are not part of the JSON-LD output. */
type PageHints = {
  changefreq?: string;
  priority?: number;
  robots?: string;
  noindex?: boolean;
  nofollow?: boolean;
  alternates?: unknown;
  readingTime?: unknown;
  meta?: boolean;
};

type DateKey =
  | 'dateCreated' | 'dateModified' | 'datePosted' | 'datePublished' | 'endDate' | 'expires'
  | 'startDate' | 'uploadDate' | 'validFrom' | 'validThrough';

type SchemaOrgObject = Extract<Thing, { '@type': string }>;

/**
 * `<Schema>` also takes `Date` objects for dates; schema-dts only knows strings. Only the item's own
 * properties are mapped: mapping nested objects too makes TypeScript compare the whole vocabulary
 * for a variable typed with schema-dts, which takes minutes.
 */
type WithDates<T> = T extends unknown ? { [K in keyof T]: K extends DateKey ? T[K] | Date : T[K] } : never;

/** A schema.org object, checked by its `@type`. Prefixed terms of other vocabularies (`ex:id`) are free. */
type SchemaOrgItem = WithDates<SchemaOrgObject> & PageHints & {
  '@context'?: unknown;
  [term: `${string}:${string}`]: unknown;
};

// None of these may match an object literal with a plain schema.org `@type`: a union member with
// an index signature that does would switch off the check of property names for that literal.
type FreeItem =
  | { '@type'?: undefined; [key: string]: any } // Record<string, any>
  | { '@type': readonly string[]; [key: string]: any }
  | { '@type': `${string}:${string}`; [key: string]: any };

/**
 * The `item` of `<Schema>`: `const book = { '@type': 'Book', … } satisfies SchemaItem`.
 * `SchemaOrgObject` itself is a member so that variables typed with schema-dts match at once.
 */
export type SchemaItem = SchemaOrgObject | SchemaOrgItem | FreeItem;

/** Keeps `T` when its `@type` is only known as `string` (a variable without a type of its own). */
export type UntypedItem<T> = T extends { '@type': infer Name } ? (string extends Name ? T : never) : never;
