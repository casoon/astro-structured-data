import { z } from 'zod';
import { missingOfferPrice } from './utils/offers.js';
import { hasPaywalledPart } from './utils/reference.js';
import { LOCAL_BUSINESS_TYPES, withLocalBusiness } from './local-business-types.js';

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------

/** Non-empty text; whitespace-only values are rejected. */
const text = z.string().trim().min(1, 'Must not be empty');

/** Absolute http(s) URL. */
const httpUrl = z.url({ protocol: /^https?$/, error: 'Must be an absolute http(s) URL' });

/** Absolute http(s) URL or root-relative path. */
const link = z.union([httpUrl, z.string().regex(/^\/(?!\/)/)], {
  error: 'Must be an absolute http(s) URL or a root-relative path starting with "/"',
});

// Date-time with offset but without seconds (`2026-11-15T10:00+01:00`), which z.iso.datetime rejects.
const minuteDateTimeWithOffset = z.iso.datetime({ offset: true, precision: -1 });
const isoDateString = z.union([z.iso.date(), z.iso.datetime({ offset: true, local: true }), minuteDateTimeWithOffset], {
  error: 'Must be an ISO 8601 date (YYYY-MM-DD) or date-time',
});

/** ISO 8601 date/date-time string or Date; always output as an ISO string. */
const dateOrStringSchema = z
  .union([isoDateString, z.date()], { error: 'Must be an ISO 8601 date (YYYY-MM-DD) or date-time, or a Date' })
  .transform((val) => (typeof val === 'string' ? val : val.toISOString()));

const isoDuration = z.iso.duration({ error: 'Must be an ISO 8601 duration like "PT1H30M"' });
const currency = z.string().regex(/^[A-Z]{3}$/, 'Must be an ISO 4217 currency code like "EUR"');
const priceValue = z.union([
  z.number().nonnegative(),
  z.string().regex(/^\d+(\.\d+)?$/, 'Must be a numeric price like "19.99"'),
]);
const languageTag = z.string().regex(/^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$/, 'Must be a BCP 47 language tag like "de" or "de-DE"');
const imageMimeType = z.string().regex(/^image\/[a-z0-9.+-]+$/i, 'Must be an image MIME type like "image/jpeg"');
// Google: "Number or Text" - a number, a percentage ("60%") or a fraction ("6/10", "6 / 10").
const ratingText = z.string().regex(
  /^(\d+(\.\d+)?\s*%|\d+(\.\d+)?\s*\/\s*\d+(\.\d+)?)$/,
  'Must be a percentage like "60%" or a fraction like "6/10"'
);
const ratingValueInput = z.union([z.number().min(0), ratingText], {
  error: 'Must be a number from 0, a percentage like "60%" or a fraction like "6/10"',
});
const bestRatingInput = z.number().positive();
const worstRatingInput = z.number().min(0);
const positiveInt = z.number().int().positive();
const authorType = z.enum(['Person', 'Organization']);
const availability = z.enum(['InStock', 'OutOfStock', 'PreOrder', 'OnlineOnly']);
const oneOrMore = <T extends z.ZodType>(schema: T) => z.union([schema, z.array(schema).min(1)]);

const postalAddress = z.strictObject({
  streetAddress: text,
  addressLocality: text,
  addressRegion: text.optional(),
  postalCode: text,
  addressCountry: text,
});

const day = '(Mo|Tu|We|Th|Fr|Sa|Su)';
const dayRange = `${day}(-${day})?`;
const time = '([01]\\d|2[0-4]):[0-5]\\d';
const openingHoursSpec = z.string().regex(
  new RegExp(`^${dayRange}(,${dayRange})*( ${time}-${time})?$`),
  'Must use the schema.org format like "Mo-Fr 09:00-18:00"'
);

// ---------------------------------------------------------------------------
// schema.org objects passed through to the output (offers, brand, shipping, returns)
//
// The known properties are validated; further schema.org properties are allowed and passed
// through unchecked, since these objects mirror schema.org types rather than component props.
// ---------------------------------------------------------------------------

/** A schema.org enumeration member, written as "InStock" or "https://schema.org/InStock". */
const schemaEnum = (members: readonly string[]) => z.string().refine(
  (value) => members.includes(value.replace(/^https?:\/\/schema\.org\//, '')),
  { error: `Must be one of ${members.join(', ')} (optionally as https://schema.org/… URL)` }
);
const countryCode = z.string().regex(/^[A-Z]{2}$/, 'Must be an ISO 3166-1 alpha-2 country code like "DE"');
const typeTag = (type: string) => z.literal(type).optional();

/** Outputs the object with its `@type` (the given one, or `type` when left out), like Google's examples. */
const withType = <T extends z.ZodType<Record<string, unknown>>>(schema: T, type: string) =>
  schema.transform((value) => ({ '@type': type, ...value }));

const monetaryAmount = withType(z.looseObject({
  '@type': typeTag('MonetaryAmount'),
  value: priceValue.optional(),
  minValue: priceValue.optional(),
  maxValue: priceValue.optional(),
  currency,
}).refine((amount) => amount.value !== undefined || amount.maxValue !== undefined, {
  message: 'Requires "value" or "maxValue"',
  path: ['value'],
}), 'MonetaryAmount');

const quantitativeDays = withType(z.looseObject({
  '@type': typeTag('QuantitativeValue'),
  minValue: z.number().int().nonnegative().optional(),
  maxValue: z.number().int().nonnegative().optional(),
  unitCode: z.string().optional(),
}).refine((v) => v.minValue === undefined || v.maxValue === undefined || v.minValue <= v.maxValue, {
  message: 'minValue must not exceed maxValue',
  path: ['minValue'],
}), 'QuantitativeValue');

const shippingDetailsSchema = withType(z.looseObject({
  '@type': typeTag('OfferShippingDetails'),
  shippingRate: monetaryAmount.optional(),
  shippingDestination: oneOrMore(withType(z.looseObject({
    '@type': typeTag('DefinedRegion'),
    addressCountry: oneOrMore(countryCode),
    addressRegion: oneOrMore(text).optional(),
  }), 'DefinedRegion')).optional(),
  deliveryTime: withType(z.looseObject({
    '@type': typeTag('ShippingDeliveryTime'),
    handlingTime: quantitativeDays.optional(),
    transitTime: quantitativeDays.optional(),
  }), 'ShippingDeliveryTime').optional(),
  doesNotShip: z.boolean().optional(),
}), 'OfferShippingDetails');

const returnPolicySchema = withType(z.looseObject({
  '@type': typeTag('MerchantReturnPolicy'),
  applicableCountry: oneOrMore(countryCode).optional(),
  returnPolicyCategory: schemaEnum([
    'MerchantReturnFiniteReturnWindow', 'MerchantReturnNotPermitted', 'MerchantReturnUnlimitedWindow', 'MerchantReturnUnspecified',
  ]).optional(),
  merchantReturnDays: z.number().int().nonnegative().optional(),
  returnMethod: oneOrMore(schemaEnum(['ReturnByMail', 'ReturnInStore', 'ReturnAtKiosk'])).optional(),
  returnFees: schemaEnum([
    'FreeReturn', 'OriginalShippingFees', 'RestockingFees', 'ReturnFeesCustomerResponsibility', 'ReturnShippingFees',
  ]).optional(),
  returnShippingFeesAmount: monetaryAmount.optional(),
  merchantReturnLink: httpUrl.optional(),
}).superRefine((policy, ctx) => {
  if (/MerchantReturnFiniteReturnWindow$/.test(policy.returnPolicyCategory ?? '') && policy.merchantReturnDays === undefined) {
    ctx.addIssue({ code: 'custom', path: ['merchantReturnDays'], message: 'Required for MerchantReturnFiniteReturnWindow' });
  }
}), 'MerchantReturnPolicy');

const imageObject = withType(z.looseObject({
  '@type': typeTag('ImageObject'),
  url: link,
}), 'ImageObject');

const brandObject = withType(z.looseObject({
  '@type': typeTag('Brand'),
  name: text,
  logo: z.union([link, imageObject]).optional(),
  url: httpUrl.optional(),
}), 'Brand');

const itemAvailability = schemaEnum([
  'BackOrder', 'Discontinued', 'InStock', 'InStoreOnly', 'LimitedAvailability', 'MadeToOrder', 'OnlineOnly',
  'OutOfStock', 'PreOrder', 'PreSale', 'Reserved', 'SoldOut',
]);

const offerCommon = {
  availability: itemAvailability.optional(),
  itemCondition: schemaEnum(['NewCondition', 'UsedCondition', 'RefurbishedCondition', 'DamagedCondition']).optional(),
  url: link.optional(),
  priceValidUntil: isoDateString.optional(),
  shippingDetails: oneOrMore(shippingDetailsSchema).optional(),
  hasMerchantReturnPolicy: oneOrMore(returnPolicySchema).optional(),
};

const priceSpecification = withType(z.looseObject({
  '@type': z.enum(['PriceSpecification', 'UnitPriceSpecification']).optional(),
  price: priceValue,
  priceCurrency: currency,
  priceType: schemaEnum(['ListPrice', 'StrikethroughPrice', 'SalePrice', 'MinimumAdvertisedPrice', 'MSRP', 'InvoicePrice', 'SRP']).optional(),
}), 'UnitPriceSpecification');

const singleOffer = withType(z.looseObject({
  '@type': typeTag('Offer'),
  price: priceValue.optional(),
  priceCurrency: currency.optional(),
  priceSpecification: oneOrMore(priceSpecification).optional(),
  ...offerCommon,
}).superRefine((offer, ctx) => {
  for (const field of missingOfferPrice(offer)) {
    ctx.addIssue({ code: 'custom', path: [field], message: 'Required unless priceSpecification is set' });
  }
}), 'Offer');

const aggregateOffer = z.looseObject({
  '@type': z.literal('AggregateOffer'),
  lowPrice: priceValue,
  highPrice: priceValue.optional(),
  priceCurrency: currency,
  offerCount: positiveInt.optional(),
  ...offerCommon,
}).refine((o) => o.highPrice === undefined || Number(o.lowPrice) <= Number(o.highPrice), {
  message: 'lowPrice must not exceed highPrice',
  path: ['lowPrice'],
});

const offerObject = z.union([aggregateOffer, singleOffer]);

/**
 * Marks a prop as recommended. `output` is the schema.org property (dot path) the prop
 * produces — the single source for both `validateRecommended` and the build-time check.
 */
function recommended<T extends z.ZodType>(schema: T, output: string): T {
  return schema.meta({ recommended: output });
}

/** Marks an alternative prop that also produces a recommended schema.org property (e.g. `offers`). */
function producesRecommended<T extends z.ZodType>(schema: T, output: string): T {
  return schema.meta({ produces: output });
}

// ---------------------------------------------------------------------------
// Cross-field rules
// ---------------------------------------------------------------------------

type Data = Record<string, unknown>;

/** Either all of `fields` are set or none. */
function requireTogether(data: Data, ctx: z.RefinementCtx, fields: string[]) {
  const present = fields.filter((f) => data[f] !== undefined);
  if (present.length === 0 || present.length === fields.length) return;
  for (const field of fields.filter((f) => data[f] === undefined)) {
    ctx.addIssue({ code: 'custom', path: [field], message: `Required when "${present.join('", "')}" is set` });
  }
}

/** `dependents` may only be set when `field` is set. */
function requireWith(data: Data, ctx: z.RefinementCtx, field: string, dependents: string[]) {
  if (data[field] !== undefined) return;
  for (const dependent of dependents.filter((d) => data[d] !== undefined)) {
    ctx.addIssue({ code: 'custom', path: [dependent], message: `Only allowed together with "${field}"` });
  }
}

function atMostOne(data: Data, ctx: z.RefinementCtx, fields: string[]) {
  const present = fields.filter((f) => data[f] !== undefined);
  if (present.length > 1) {
    ctx.addIssue({ code: 'custom', path: [present[1]], message: `Use only one of "${fields.join('", "')}"` });
  }
}

const HAS_OFFSET_RE = /T.*(Z|[+-]\d{2}:\d{2})$/;
const HOUR = 3_600_000;

/** Milliseconds of an ISO date or date-time; without an offset its wall-clock time read as UTC, never in the machine's zone. */
const wallTime = (value: string) => Date.parse(value.includes('T') && !HAS_OFFSET_RE.test(value) ? `${value}Z` : value);

/**
 * Whether `b` is before `a`. Two values without an offset share a zone and compare directly. Next
 * to a value with an offset, one without could lie in any zone (UTC-12 to UTC+14), so it only
 * counts as before when it is in all of them.
 */
function isBefore(b: string, a: string): boolean {
  const zoned = { a: HAS_OFFSET_RE.test(a), b: HAS_OFFSET_RE.test(b) };
  const latestB = wallTime(b) + (!zoned.b && zoned.a ? 12 * HOUR : 0);
  const earliestA = wallTime(a) - (!zoned.a && zoned.b ? 14 * HOUR : 0);
  return latestB < earliestA;
}

/** `later` must not be before `earlier` (both ISO strings after parsing). */
function notBefore(data: Data, ctx: z.RefinementCtx, earlier: string, later: string) {
  const a = data[earlier];
  const b = data[later];
  if (typeof a === 'string' && typeof b === 'string' && isBefore(b, a)) {
    ctx.addIssue({ code: 'custom', path: [later], message: `Must not be before "${earlier}"` });
  }
}

const IMAGE_DETAIL_FIELDS = ['imageWidth', 'imageHeight', 'imageFormat', 'imageCaption'];

/** `paywalledSelector` marks the paywalled part of a page, so the page must not be declared free. */
function requirePaywall(data: Data, ctx: z.RefinementCtx) {
  if (data.paywalledSelector !== undefined && data.isAccessibleForFree !== false) {
    ctx.addIssue({ code: 'custom', path: ['paywalledSelector'], message: 'Only allowed together with "isAccessibleForFree" set to false' });
  }
}

/** An image object carries its own details; the separate `image…` props belong to an image given as a URL. */
function rejectDetailsOnImageObject(data: Data, ctx: z.RefinementCtx, field: string) {
  const image = data[field];
  if (typeof image !== 'object' || image === null || Array.isArray(image)) return;
  for (const detail of IMAGE_DETAIL_FIELDS.filter((f) => data[f] !== undefined)) {
    ctx.addIssue({ code: 'custom', path: [detail], message: `Not allowed with an image object in "${field}" (set width, height, format and caption inside the object)` });
  }
}

// ---------------------------------------------------------------------------
// Component schemas
// ---------------------------------------------------------------------------

// Page-level hints accepted by every component (sitemap data-attributes and `meta`, never JSON-LD).
export const sitemapShape = {
  // `false` keeps the schema out of generateMeta: it never drives the page's description, title
  // or Open Graph tags (e.g. an event teaser on a start page). Default: eligible.
  meta: z.boolean().optional(),
  changefreq: z.enum(['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never']).optional(),
  priority: z.number().min(0).max(1).optional(),
};
export type SitemapProps = z.input<z.ZodObject<typeof sitemapShape>>;

// Reference to another node by `id` and/or `url` with a free `type` — for isPartOf, hasPart,
// about, mentions, product variants, parent organizations and the like.
const referenceShape = {
  type: text.optional(),
  id: text.optional(),
  name: text.optional(),
  headline: text.optional(),
  url: link.optional(),
};
const hasIdOrUrl = (ref: { id?: string; url?: string }) => ref.id !== undefined || ref.url !== undefined;
const idOrUrlMessage = { message: 'Needs "id" or "url"' };
const reference = z.strictObject(referenceShape).refine(hasIdOrUrl, idOrUrlMessage);
const references = oneOrMore(reference).optional();
// A served area: a place name as text, or a place with a schema.org type (default `Place`).
const servedArea = z.union([
  text,
  z.strictObject({
    type: z.enum(['Place', 'AdministrativeArea', 'City', 'State', 'Country']).optional(),
    name: text,
    id: text.optional(),
    url: httpUrl.optional(),
  }),
]);
const partReferences = z.array(
  z.strictObject({ ...referenceShape, position: positiveInt.optional() }).refine(hasIdOrUrl, idOrUrlMessage)
).min(1).optional();

// Image metadata (Google "Image metadata"): license information shown with an image in Google Images.
const imageCreator = z.strictObject({
  type: authorType.optional(),
  name: text,
  id: text.optional(),
  url: link.optional(),
});
const imageMetadataShape = {
  license: httpUrl.optional(),
  acquireLicensePage: httpUrl.optional(),
  creditText: text.optional(),
  creator: oneOrMore(imageCreator).optional(),
  copyrightNotice: text.optional(),
};
const IMAGE_METADATA_SOURCES = ['creator', 'creditText', 'copyrightNotice', 'license'];
/** Google needs at least one of creator, creditText, copyrightNotice or license for image metadata. */
function requireImageMetadataSource(data: Data, ctx: z.RefinementCtx) {
  if (data.acquireLicensePage !== undefined && IMAGE_METADATA_SOURCES.every((field) => data[field] === undefined)) {
    ctx.addIssue({
      code: 'custom',
      path: ['acquireLicensePage'],
      message: 'Needs at least one of "creator", "creditText", "copyrightNotice" or "license"',
    });
  }
}
// An image given as an object: its URL, optional details and license metadata.
const imageDetails = {
  width: positiveInt.optional(),
  height: positiveInt.optional(),
  format: imageMimeType.optional(),
  caption: text.optional(),
};
const imageWithMetadata = z.strictObject({ url: link, ...imageDetails, ...imageMetadataShape })
  .superRefine(requireImageMetadataSource);
/** An image: a URL, or an object that adds details and license metadata (output with `contentUrl`). */
const imageInput = z.union([link, imageWithMetadata]);

const contactPointSchema = z.strictObject({
  contactType: text,
  telephone: text.optional(),
  email: z.email().optional(),
  availableLanguage: oneOrMore(text).optional(),
  areaServed: oneOrMore(text).optional(),
});
// Identity data of an organization, shared by OrganizationSchema and LocalBusinessSchema.
const organizationIdentityShape = {
  alternateName: oneOrMore(text).optional(),
  legalName: text.optional(),
  logoUrl: link.optional(),
  logoWidth: positiveInt.optional(),
  logoHeight: positiveInt.optional(),
  vatID: text.optional(),
  taxID: text.optional(),
  knowsAbout: oneOrMore(text).optional(),
  contactPoint: oneOrMore(contactPointSchema).optional(),
};

// 1. Article
const structuredAuthor = z.strictObject({
  name: text,
  type: authorType.optional(),
  url: link.optional(),
  id: text.optional(),
  jobTitle: text.optional(),
  sameAs: z.array(httpUrl).min(1).optional(),
});

export const articleZodSchema = z.object({
  id: text.optional(),
  title: text,
  description: text,
  datePublished: dateOrStringSchema,
  dateModified: recommended(dateOrStringSchema.optional(), 'dateModified'),
  authorName: oneOrMore(text).optional(),
  authors: z.array(structuredAuthor).min(1).optional(),
  authorType: authorType.optional(),
  authorUrl: link.optional(),
  authorId: text.optional(),
  imageUrl: recommended(oneOrMore(imageInput).optional(), 'image'),
  imageWidth: positiveInt.optional(),
  imageHeight: positiveInt.optional(),
  imageFormat: imageMimeType.optional(),
  imageCaption: text.optional(),
  publisherName: recommended(text.optional(), 'publisher'),
  publisherLogo: recommended(link.optional(), 'publisher.logo'),
  publisherId: text.optional(),
  schemaType: z.enum(['Article', 'BlogPosting', 'NewsArticle']).optional(),
  inLanguage: languageTag.optional(),
  articleSection: text.optional(),
  keywords: oneOrMore(text).optional(),
  wordCount: positiveInt.optional(),
  readingTimeMinutes: positiveInt.optional(),
  isAccessibleForFree: z.boolean().optional(),
  paywalledSelector: oneOrMore(text).optional(),
  speakable: z.array(text).min(1).optional(),
  isPartOfHeadline: text.optional(),
  isPartOfUrl: link.optional(),
  isPartOf: references,
  seriesPosition: positiveInt.optional(),
  hasPart: partReferences,
  about: references,
  mentions: references,
  // Links to nodes defined elsewhere (e.g. a PersonSchema or OrganizationSchema with a fixed id).
  author: references,
  publisher: producesRecommended(reference.optional(), 'publisher'),
  creator: references,
}).superRefine((data, ctx) => {
  if (data.authorName === undefined && data.authors === undefined && data.author === undefined) {
    ctx.addIssue({ code: 'custom', path: ['authorName'], message: 'One of "authorName", "authors" or "author" is required' });
  }
  atMostOne(data, ctx, ['authorName', 'authors', 'author']);
  for (const field of ['publisherName', 'publisherLogo', 'publisherId']) atMostOne(data, ctx, ['publisher', field]);
  requireWith(data, ctx, 'imageUrl', IMAGE_DETAIL_FIELDS);
  rejectDetailsOnImageObject(data, ctx, 'imageUrl');
  requirePaywall(data, ctx);
  requireTogether(data, ctx, ['isPartOfHeadline', 'isPartOfUrl']);
  atMostOne(data, ctx, ['isPartOf', 'isPartOfUrl']);
  if (data.isPartOf === undefined && data.isPartOfUrl === undefined && data.seriesPosition !== undefined) {
    ctx.addIssue({ code: 'custom', path: ['seriesPosition'], message: 'Only allowed together with "isPartOf" or "isPartOfUrl"' });
  }
  if (Array.isArray(data.authorName)) {
    for (const field of ['authorUrl', 'authorId'] as const) {
      if (data[field] !== undefined) {
        ctx.addIssue({ code: 'custom', path: [field], message: 'Not supported with multiple authors (use "authors" array instead)' });
      }
    }
  }
  notBefore(data, ctx, 'datePublished', 'dateModified');
});

// 2. FAQ
export const faqZodSchema = z.object({
  id: text.optional(),
  /** Google retired FAQ rich results on 7 May 2026; FAQPage stays valid schema.org markup, but Google Search no longer shows a rich result for it. */
  questions: z.array(
    z.strictObject({
      question: text,
      answer: text,
    })
  ).min(1, 'At least one question is required'),
});

// A review (Google "Review snippet"), shared by every component that takes `reviews`.
const reviewShape = {
  // Google: an author name of 100 characters or more makes the review ineligible for author-based snippets.
  authorName: text.max(99, 'Review author name must be shorter than 100 characters (Google: otherwise not eligible for review snippets)'),
  authorType: authorType.optional(),
  datePublished: dateOrStringSchema.optional(),
  reviewBody: text,
  ratingValue: ratingValueInput,
  bestRating: bestRatingInput.optional(),
  worstRating: worstRatingInput.optional(),
};
/**
 * The rating lies on the scale: not above bestRating (default 5), not below worstRating (default 0, so
 * ratings below Google's default minimum of 1 stay valid), and worstRating is below bestRating. A
 * percentage or fraction carries its own scale and excludes bestRating/worstRating.
 */
function checkRatingScale(data: { ratingValue: number | string; bestRating?: number; worstRating?: number }, ctx: z.RefinementCtx) {
  if (typeof data.ratingValue === 'string') {
    if (!ratingText.safeParse(data.ratingValue).success) return;
    for (const field of ['bestRating', 'worstRating'] as const) {
      if (data[field] !== undefined) {
        ctx.addIssue({ code: 'custom', path: [field], message: 'Not allowed with a percentage or fraction ratingValue' });
      }
    }
    const isPercentage = data.ratingValue.includes('%');
    const [value, scale] = data.ratingValue.split(isPercentage ? '%' : '/').map((part) => parseFloat(part));
    if (isPercentage && value > 100) {
      ctx.addIssue({ code: 'custom', path: ['ratingValue'], message: 'A percentage ratingValue must not exceed 100%' });
    }
    if (!isPercentage && !(scale > 0 && value <= scale)) {
      ctx.addIssue({ code: 'custom', path: ['ratingValue'], message: 'A fraction ratingValue needs a positive denominator and must not exceed it' });
    }
    return;
  }
  const best = data.bestRating ?? 5;
  if (data.ratingValue > best) {
    ctx.addIssue({ code: 'custom', path: ['ratingValue'], message: 'ratingValue must not exceed bestRating (default 5)' });
  }
  if (data.worstRating !== undefined && data.ratingValue < data.worstRating) {
    ctx.addIssue({ code: 'custom', path: ['ratingValue'], message: 'ratingValue must not be below worstRating' });
  }
  if (data.worstRating !== undefined && data.worstRating >= best) {
    ctx.addIssue({ code: 'custom', path: ['worstRating'], message: 'worstRating must be below bestRating (default 5)' });
  }
}
/**
 * Aggregate rating props: `ratingValue` needs `reviewCount` or `ratingCount` (Google: at least one) and the
 * other way round; `bestRating`/`worstRating` only with `ratingValue`, which lies on their scale.
 */
function checkAggregateRating(data: Data, ctx: z.RefinementCtx) {
  const counts = ['reviewCount', 'ratingCount'].filter((f) => data[f] !== undefined);
  if (data.ratingValue !== undefined && counts.length === 0) {
    ctx.addIssue({ code: 'custom', path: ['reviewCount'], message: 'Required when "ratingValue" is set ("ratingCount" works as well)' });
  }
  if (data.ratingValue === undefined && counts.length > 0) {
    ctx.addIssue({ code: 'custom', path: ['ratingValue'], message: `Required when "${counts.join('", "')}" is set` });
  }
  requireWith(data, ctx, 'ratingValue', ['bestRating', 'worstRating']);
  if (data.ratingValue !== undefined) {
    checkRatingScale(data as Parameters<typeof checkRatingScale>[0], ctx);
  }
}
const reviewSchema = z.strictObject(reviewShape).superRefine(checkRatingScale);
const reviewsProp = z.array(reviewSchema).min(1).optional();
// Rating and reviews for the types Google shows review snippets for (the rating props come as a pair).
const ratingShape = {
  ratingValue: ratingValueInput.optional(),
  reviewCount: positiveInt.optional(),
  ratingCount: positiveInt.optional(),
  bestRating: bestRatingInput.optional(),
  worstRating: worstRatingInput.optional(),
  reviews: reviewsProp,
};

// 3. Product
export const productZodSchema = z.object({
  id: text.optional(),
  name: text,
  description: text,
  imageUrl: oneOrMore(link),
  // Simple offer fields
  price: recommended(priceValue.optional(), 'offers'),
  priceCurrency: recommended(currency.optional(), 'offers'),
  availability: availability.optional(),
  // Advanced offer structures
  offers: producesRecommended(oneOrMore(offerObject).optional(), 'offers'),
  priceRange: producesRecommended(z.strictObject({
    lowPrice: priceValue,
    highPrice: priceValue,
    priceCurrency: currency,
    offerCount: positiveInt.optional(),
  }).refine((range) => Number(range.lowPrice) <= Number(range.highPrice), {
    message: 'lowPrice must not exceed highPrice',
    path: ['lowPrice'],
  }).optional(), 'offers'),
  // Identifiers & Brand
  brand: recommended(z.union([text, brandObject]).optional(), 'brand'),
  sku: recommended(text.optional(), 'sku'),
  gtin: z.string().regex(/^(\d{8}|\d{12,14})$/, 'Must be a GTIN-8, -12, -13 or -14').optional(),
  // Ratings & Reviews
  ratingValue: recommended(ratingValueInput.optional(), 'aggregateRating'),
  reviewCount: recommended(positiveInt.optional(), 'aggregateRating'),
  ratingCount: producesRecommended(positiveInt.optional(), 'aggregateRating'),
  bestRating: bestRatingInput.optional(),
  worstRating: worstRatingInput.optional(),
  reviews: reviewsProp,
  // Shipping & Return Policy
  shippingDetails: shippingDetailsSchema.optional(),
  returnPolicy: returnPolicySchema.optional(),
  // Relations to other products
  isVariantOf: reference.optional(),
  hasVariant: partReferences,
  isRelatedTo: references,
  isSimilarTo: references,
  isAccessoryOrSparePartFor: references,
  isConsumableFor: references,
}).superRefine((data, ctx) => {
  atMostOne(data, ctx, ['offers', 'priceRange', 'price']);
  requireTogether(data, ctx, ['price', 'priceCurrency']);
  requireWith(data, ctx, 'price', ['availability']);
  checkAggregateRating(data, ctx);
});

const openingHoursSpecificationEntry = z.strictObject({
  dayOfWeek: oneOrMore(z.enum(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'])),
  opens: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Must be HH:MM (24h)'),
  closes: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Must be HH:MM (24h)'),
});

// Service offers: also used per item of a LocalBusiness offer catalog.
const servicePriceSpecification = withType(z.looseObject({
  '@type': z.enum(['PriceSpecification', 'UnitPriceSpecification']).optional(),
  price: priceValue.optional(),
  minPrice: priceValue.optional(),
  maxPrice: priceValue.optional(),
  priceCurrency: currency,
  valueAddedTaxIncluded: z.boolean().optional(),
}).superRefine((spec, ctx) => {
  if (spec.price === undefined && spec.minPrice === undefined) {
    ctx.addIssue({ code: 'custom', path: ['price'], message: 'Requires "price" or "minPrice"' });
  }
  atMostOne(spec, ctx, ['price', 'minPrice']);
  if (spec.maxPrice !== undefined && spec.price !== undefined) {
    ctx.addIssue({ code: 'custom', path: ['maxPrice'], message: 'Only allowed together with "minPrice"' });
  }
  if (spec.minPrice !== undefined && spec.maxPrice !== undefined && Number(spec.minPrice) > Number(spec.maxPrice)) {
    ctx.addIssue({ code: 'custom', path: ['minPrice'], message: 'minPrice must not exceed maxPrice' });
  }
}), 'PriceSpecification');

// A service offer may state a price range via `priceSpecification` and needs no price at all.
const serviceOffer = withType(z.looseObject({
  '@type': typeTag('Offer'),
  price: priceValue.optional(),
  priceCurrency: currency.optional(),
  priceSpecification: oneOrMore(servicePriceSpecification).optional(),
  ...offerCommon,
}).superRefine((offer, ctx) => requireTogether(offer, ctx, ['price', 'priceCurrency'])), 'Offer');

// A list entry: a summary link (`url`), an embedded node (`item`, any @type) or a reference.
const itemListEntry = z.strictObject({
  url: link.optional(),
  name: text.optional(),
  item: z.looseObject({ '@type': text }).optional(),
  reference: reference.optional(),
});
const itemListShape = {
  name: text.optional(),
  itemListOrder: z.enum(['Ascending', 'Descending', 'Unordered']).optional(),
  items: z.array(itemListEntry).min(1, 'At least one list item is required'),
};
/** One entry kind per list; embedded items share one @type (carousel rules). */
function checkItemList(list: { items: Array<z.infer<typeof itemListEntry>> }, ctx: z.RefinementCtx, path: Array<string | number> = []) {
  list.items.forEach((entry, index) => {
    const kinds = (['url', 'item', 'reference'] as const).filter((kind) => entry[kind] !== undefined);
    if (kinds.length !== 1) {
      ctx.addIssue({ code: 'custom', path: [...path, 'items', index], message: 'Needs exactly one of "url", "item" or "reference"' });
    }
    if (entry.name !== undefined && entry.url === undefined) {
      ctx.addIssue({ code: 'custom', path: [...path, 'items', index, 'name'], message: 'Only allowed together with "url"' });
    }
  });
  const summary = list.items.filter((entry) => entry.url !== undefined).length;
  if (summary > 0 && summary < list.items.length) {
    ctx.addIssue({ code: 'custom', path: [...path, 'items'], message: 'A list of URLs must consist of URLs only' });
  }
  const types = new Set(list.items.flatMap((entry) => (entry.item ? [entry.item['@type']] : [])));
  if (types.size > 1) {
    ctx.addIssue({ code: 'custom', path: [...path, 'items'], message: `All embedded items need the same @type (found ${[...types].join(', ')})` });
  }
}

// 4. Local Business (all fields optional — site-wide defaults can fill them in; the
// component requires a name after merging).
export const localBusinessZodSchema = z.object({
  type: z.enum(LOCAL_BUSINESS_TYPES).optional(),
  name: text.optional(),
  ...organizationIdentityShape,
  id: text.optional(),
  url: recommended(httpUrl.optional(), 'url'),
  description: text.optional(),
  imageUrl: recommended(link.optional(), 'image'),
  telephone: recommended(text.optional(), 'telephone'),
  email: z.email().optional(),
  priceRange: text.optional(),
  address: recommended(postalAddress.optional(), 'address'),
  geo: recommended(z.strictObject({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  }).optional(), 'geo'),
  openingHours: recommended(z.array(openingHoursSpec).min(1).optional(), 'openingHours'),
  openingHoursSpecification: producesRecommended(z.array(openingHoursSpecificationEntry).min(1).optional(), 'openingHours'),
  sameAs: recommended(z.array(httpUrl).min(1).optional(), 'sameAs'),
  areaServed: oneOrMore(servedArea).optional(),
  founder: references,
  ...ratingShape,
  offerCatalog: z.strictObject({
    name: text,
    items: z.array(z.strictObject({
      name: text,
      description: text.optional(),
      url: link.optional(),
      type: z.enum(['Service', 'Product']).optional(),
      offers: oneOrMore(serviceOffer).optional(),
    })).min(1),
  }).optional(),
  parentOrganization: reference.optional(),
  subOrganization: references,
}).superRefine((data, ctx) => {
  checkAggregateRating(data, ctx);
});

// 5. Event
export const eventZodSchema = z.object({
  id: text.optional(),
  name: text,
  startDate: dateOrStringSchema,
  endDate: recommended(dateOrStringSchema.optional(), 'endDate'),
  description: recommended(text.optional(), 'description'),
  imageUrl: recommended(oneOrMore(link).optional(), 'image'),
  url: recommended(httpUrl.optional(), 'url'),
  // Physical venue (Offline/Mixed) and/or stream URL (Online/Mixed), see the rules below.
  locationName: text.optional(),
  locationAddress: postalAddress.optional(),
  onlineUrl: httpUrl.optional(),
  attendanceMode: z.enum(['Offline', 'Online', 'Mixed']).optional(),
  status: z.enum(['Scheduled', 'Cancelled', 'Postponed', 'Rescheduled']).optional(),
  price: recommended(priceValue.optional(), 'offers'),
  priceCurrency: recommended(currency.optional(), 'offers'),
  availability: availability.optional(),
  validFrom: dateOrStringSchema.optional(),
  organizer: recommended(z.strictObject({
    name: text,
    url: httpUrl.optional(),
    id: text.optional(),
  }).optional(), 'organizer'),
  performer: z.strictObject({
    name: text,
    url: httpUrl.optional(),
    id: text.optional(),
    type: z.enum(['Person', 'Organization', 'PerformingGroup']).optional(),
  }).optional(),
  superEvent: reference.optional(),
  subEvent: partReferences,
  about: references,
  ...ratingShape,
}).superRefine((data, ctx) => {
  checkAggregateRating(data, ctx);
  // Offline events need a Place, Online events a VirtualLocation, Mixed events both.
  const mode = data.attendanceMode ?? 'Offline';
  const hasVenue = mode !== 'Online';
  const hasStream = mode !== 'Offline';
  for (const field of ['locationName', 'locationAddress'] as const) {
    if (hasVenue && data[field] === undefined) {
      ctx.addIssue({ code: 'custom', path: [field], message: `Required for ${mode} events` });
    }
    if (!hasVenue && data[field] !== undefined) {
      ctx.addIssue({ code: 'custom', path: [field], message: 'Not allowed for Online events (use onlineUrl, or attendanceMode "Mixed")' });
    }
  }
  if (hasStream && data.onlineUrl === undefined) {
    ctx.addIssue({ code: 'custom', path: ['onlineUrl'], message: `Required for ${mode} events` });
  }
  if (!hasStream && data.onlineUrl !== undefined) {
    ctx.addIssue({ code: 'custom', path: ['onlineUrl'], message: 'Only allowed for attendanceMode "Online" or "Mixed"' });
  }
  requireTogether(data, ctx, ['price', 'priceCurrency']);
  requireWith(data, ctx, 'price', ['availability']);
  notBefore(data, ctx, 'startDate', 'endDate');
});

// 6. Organization (name falls back to `defaultArticlePublisher.name`)
export const organizationZodSchema = z.object({
  name: text.optional(),
  ...organizationIdentityShape,
  description: text.optional(),
  id: text.optional(),
  url: httpUrl.optional(),
  foundingDate: dateOrStringSchema.optional(),
  areaServed: oneOrMore(servedArea).optional(),
  sameAs: recommended(z.array(httpUrl).min(1).optional(), 'sameAs'),
  telephone: recommended(text.optional(), 'telephone'),
  email: recommended(z.email().optional(), 'email'),
  address: recommended(postalAddress.optional(), 'address'),
  founder: references,
  parentOrganization: reference.optional(),
  subOrganization: references,
  ...ratingShape,
}).superRefine((data, ctx) => {
  checkAggregateRating(data, ctx);
});

// 7. WebPage
export const webPageZodSchema = z.object({
  schemaType: z.enum(['WebPage', 'AboutPage', 'ContactPage', 'ItemPage', 'SearchResultsPage', 'FAQPage', 'ProfilePage', 'CollectionPage']).optional(),
  title: text,
  description: recommended(text.optional(), 'description'),
  url: httpUrl.optional(),
  inLanguage: languageTag.optional(),
  datePublished: recommended(dateOrStringSchema.optional(), 'datePublished'),
  dateModified: recommended(dateOrStringSchema.optional(), 'dateModified'),
  isAccessibleForFree: z.boolean().optional(),
  paywalledSelector: oneOrMore(text).optional(),
  image: recommended(imageInput.optional(), 'image'),
  imageWidth: positiveInt.optional(),
  imageHeight: positiveInt.optional(),
  imageFormat: imageMimeType.optional(),
  imageCaption: text.optional(),
  primaryImageOfPage: imageInput.optional(),
  author: recommended(z.strictObject({
    name: text,
    url: link.optional(),
    id: text.optional(),
    type: authorType.optional(),
  }).optional(), 'author'),
  publisher: z.strictObject({
    name: text,
    url: httpUrl.optional(),
    logo: link.optional(),
    id: text.optional(),
  }).optional(),
  breadcrumb: reference.optional(),
  robots: z.string().regex(
    /^[a-z-]+(:[\w-]+)?(\s*,\s*[a-z-]+(:[\w-]+)?)*$/i,
    'Must be a comma-separated list of robots directives like "noindex, nofollow"'
  ).optional(),
  alternates: z.array(z.strictObject({
    href: httpUrl,
    hreflang: z.union([languageTag, z.literal('x-default')]),
  })).min(1).optional(),
  isPartOf: references,
  hasPart: partReferences,
  mainEntity: references,
  about: references,
  creator: references,
}).superRefine((data, ctx) => {
  requireWith(data, ctx, 'image', IMAGE_DETAIL_FIELDS);
  rejectDetailsOnImageObject(data, ctx, 'image');
  requirePaywall(data, ctx);
  notBefore(data, ctx, 'datePublished', 'dateModified');
});

// 8. WebSite
export const webSiteZodSchema = z.object({
  name: text,
  alternateName: oneOrMore(text).optional(),
  description: text.optional(),
  inLanguage: languageTag.optional(),
  publisher: reference.optional(),
  url: httpUrl.optional(),
  id: text.optional(),
  /** @deprecated Google retired Sitelinks Searchbox in November 2024. Kept optional for backwards compatibility. */
  searchQueryInput: z.string().regex(/^[A-Za-z0-9_-]+$/, 'Must be a query parameter name like "q"').optional(),
});

// 9. ProfilePage
export const profilePageZodSchema = z.object({
  name: text,
  id: text.optional(),
  mainEntityType: z.enum(['Person', 'Organization']).optional(),
  url: link.optional(),
  alternateName: text.optional(),
  identifier: text.optional(),
  jobTitle: text.optional(),
  worksFor: z.union([text, reference]).optional(),
  knowsAbout: oneOrMore(text).optional(),
  dateCreated: dateOrStringSchema.optional(),
  dateModified: dateOrStringSchema.optional(),
  description: recommended(text.optional(), 'mainEntity.description'),
  imageUrl: recommended(link.optional(), 'mainEntity.image'),
  sameAs: recommended(z.array(httpUrl).min(1).optional(), 'mainEntity.sameAs'),
  publishingPrinciples: link.optional(),
  isPartOf: references,
  about: references,
});

// 10. JobPosting (hiring organization falls back to `defaultArticlePublisher`)
const employmentType = z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACTOR', 'TEMPORARY', 'INTERN', 'VOLUNTEER', 'OTHER']);
export const jobPostingZodSchema = z.object({
  id: text.optional(),
  title: text,
  description: text,
  datePosted: dateOrStringSchema,
  validThrough: recommended(dateOrStringSchema.optional(), 'validThrough'),
  employmentType: recommended(employmentType.optional(), 'employmentType'),
  hiringOrganizationName: text.optional(),
  hiringOrganizationUrl: httpUrl.optional(),
  hiringOrganizationLogo: link.optional(),
  hiringOrganizationId: text.optional(),
  jobLocation: postalAddress.optional(),
  baseSalary: recommended(z.strictObject({
    value: z.union([
      z.number().positive(),
      z.string().regex(/^\d+(\.\d+)?$/, 'Must be a numeric amount like "50000"'),
    ]),
    currency,
    unit: z.enum(['HOUR', 'DAY', 'WEEK', 'MONTH', 'YEAR']),
  }).optional(), 'baseSalary'),
  identifier: recommended(z.strictObject({
    name: text,
    value: text,
  }).optional(), 'identifier'),
  directApply: recommended(z.boolean().optional(), 'directApply'),
  jobLocationType: z.literal('TELECOMMUTE').optional(),
  applicantLocationRequirements: oneOrMore(text).optional(),
}).superRefine((data, ctx) => {
  const remote = data.jobLocationType === 'TELECOMMUTE';
  if (!data.jobLocation && !remote) {
    ctx.addIssue({ code: 'custom', path: ['jobLocation'], message: 'Required unless jobLocationType is "TELECOMMUTE"' });
  }
  if (remote && !data.applicantLocationRequirements) {
    ctx.addIssue({ code: 'custom', path: ['applicantLocationRequirements'], message: 'Required for remote jobs (jobLocationType "TELECOMMUTE")' });
  }
  if (!remote && data.applicantLocationRequirements) {
    ctx.addIssue({ code: 'custom', path: ['applicantLocationRequirements'], message: 'Only allowed for remote jobs (jobLocationType "TELECOMMUTE")' });
  }
  notBefore(data, ctx, 'datePosted', 'validThrough');
});

// 11. SoftwareApp
export const softwareAppZodSchema = z.object({
  type: z.enum(['SoftwareApplication', 'WebApplication', 'MobileApplication']).optional(),
  id: text.optional(),
  name: text,
  description: recommended(text.optional(), 'description'),
  url: recommended(httpUrl.optional(), 'url'),
  operatingSystem: recommended(text.optional(), 'operatingSystem'),
  applicationCategory: recommended(text.optional(), 'applicationCategory'),
  inLanguage: text.optional(),
  price: recommended(priceValue.optional(), 'offers'),
  priceCurrency: recommended(currency.optional(), 'offers'),
  ratingValue: recommended(ratingValueInput.optional(), 'aggregateRating'),
  reviewCount: recommended(positiveInt.optional(), 'aggregateRating'),
  ratingCount: producesRecommended(positiveInt.optional(), 'aggregateRating'),
  bestRating: bestRatingInput.optional(),
  worstRating: worstRatingInput.optional(),
  reviews: reviewsProp,
  isPartOf: references,
  hasPart: partReferences,
  about: references,
  author: references,
  creator: references,
  publisher: reference.optional(),
}).superRefine((data, ctx) => {
  requireTogether(data, ctx, ['price', 'priceCurrency']);
  checkAggregateRating(data, ctx);
});

// 12. CollectionPage
export const collectionPageZodSchema = z.object({
  id: text.optional(),
  name: text,
  description: text,
  products: z.array(z.strictObject({
    name: text,
    url: link,
    price: priceValue.optional(),
    priceCurrency: currency.optional(),
    imageUrl: link.optional(),
  }).superRefine((product, ctx) => requireTogether(product, ctx, ['price', 'priceCurrency'])))
    .min(1, 'At least one product is required').optional(),
  mainEntity: z.strictObject({ id: text.optional(), ...itemListShape }).optional(),
  primaryImageOfPage: imageInput.optional(),
  isPartOf: references,
  hasPart: partReferences,
  about: references,
  author: references,
  creator: references,
  publisher: reference.optional(),
}).superRefine((data, ctx) => {
  if (data.products === undefined && data.mainEntity === undefined) {
    ctx.addIssue({ code: 'custom', path: ['products'], message: 'Needs "products" or "mainEntity" (the list of items on the page)' });
  }
  atMostOne(data, ctx, ['products', 'mainEntity']);
  if (data.mainEntity) checkItemList(data.mainEntity, ctx, ['mainEntity']);
});

// 13. Breadcrumb
export const breadcrumbZodSchema = z.object({
  id: text.optional(),
  items: z.array(z.strictObject({
    name: text,
    url: link,
  })).min(1, 'At least one breadcrumb item is required'),
});

// 14. AutoBreadcrumb
export const autoBreadcrumbZodSchema = z.object({
  id: text.optional(),
  trailingSlash: z.enum(['always', 'never', 'ignore']).optional(),
  labels: z.record(z.string(), text).optional(),
  homeLabel: text.optional(),
  ignoreSegments: z.array(text).optional(),
  prependBreadcrumbs: z.array(z.strictObject({
    name: text,
    url: link,
  })).optional(),
  appendBreadcrumbs: z.array(z.strictObject({
    name: text,
    url: link,
  })).optional(),
});

// 15. Recipe
export const recipeZodSchema = z.object({
  id: text.optional(),
  name: text,
  description: text,
  imageUrl: oneOrMore(link),
  authorName: oneOrMore(text),
  authorType: authorType.optional(),
  authorId: text.optional(),
  prepTime: recommended(isoDuration.optional(), 'prepTime'),
  cookTime: recommended(isoDuration.optional(), 'cookTime'),
  totalTime: isoDuration.optional(),
  recipeYield: recommended(z.union([text, z.number().positive()]).optional(), 'recipeYield'),
  recipeCategory: recommended(text.optional(), 'recipeCategory'),
  recipeCuisine: recommended(text.optional(), 'recipeCuisine'),
  calories: recommended(z.union([z.number().nonnegative(), text]).optional(), 'nutrition'),
  ingredients: z.array(text).min(1, 'At least one ingredient is required'),
  instructions: z.union([
    z.array(text).min(1, 'At least one instruction is required'),
    z.array(
      z.strictObject({
        text,
        name: text.optional(),
        imageUrl: link.optional(),
        url: link.optional(),
      })
    ).min(1, 'At least one instruction is required'),
  ]),
  ratingValue: recommended(ratingValueInput.optional(), 'aggregateRating'),
  reviewCount: recommended(positiveInt.optional(), 'aggregateRating'),
  ratingCount: producesRecommended(positiveInt.optional(), 'aggregateRating'),
  bestRating: bestRatingInput.optional(),
  worstRating: worstRatingInput.optional(),
  reviews: reviewsProp,
  datePublished: dateOrStringSchema.optional(),
  isPartOf: references,
  hasPart: partReferences,
  about: references,
  creator: references,
  publisher: reference.optional(),
}).superRefine((data, ctx) => {
  checkAggregateRating(data, ctx);
  if (Array.isArray(data.authorName) && data.authorId !== undefined) {
    ctx.addIssue({ code: 'custom', path: ['authorId'], message: 'Not supported with multiple authors' });
  }
});

// 16. Video
export const videoZodSchema = z.object({
  id: text.optional(),
  name: text,
  description: text,
  thumbnailUrl: oneOrMore(link),
  uploadDate: dateOrStringSchema,
  duration: recommended(isoDuration.optional(), 'duration'),
  contentUrl: recommended(link.optional(), 'contentUrl'),
  embedUrl: recommended(link.optional(), 'embedUrl'),
  interactionCount: recommended(z.union([
    z.number().int().nonnegative(),
    z.string().regex(/^\d+$/, 'Must be a whole number'),
  ]).optional(), 'interactionStatistic'),
  expires: dateOrStringSchema.optional(),
  publisher: recommended(z.strictObject({
    name: text,
    logoUrl: link.optional(),
    id: text.optional(),
  }).optional(), 'publisher'),
  isPartOf: references,
  hasPart: partReferences,
  about: references,
  author: references,
  creator: references,
}).superRefine((data, ctx) => {
  if (!data.contentUrl && !data.embedUrl) {
    ctx.addIssue({ code: 'custom', path: ['contentUrl'], message: 'Either contentUrl or embedUrl is required for Google video indexing' });
  }
  notBefore(data, ctx, 'uploadDate', 'expires');
});

// 17. Service
export const serviceZodSchema = z.object({
  id: text.optional(),
  name: text,
  description: text.optional(),
  url: httpUrl.optional(),
  serviceType: text.optional(),
  provider: reference.optional(),
  areaServed: oneOrMore(servedArea).optional(),
  audience: oneOrMore(z.strictObject({ audienceType: text })).optional(),
  offers: oneOrMore(serviceOffer).optional(),
  mainEntityOfPage: reference.optional(),
});

// 18. Person (an address may be as coarse as locality and country)
const personAddress = z.strictObject({
  streetAddress: text.optional(),
  addressLocality: text,
  addressRegion: text.optional(),
  postalCode: text.optional(),
  addressCountry: text,
});

export const personZodSchema = z.object({
  id: text.optional(),
  name: text,
  url: link.optional(),
  jobTitle: text.optional(),
  email: z.email().optional(),
  description: text.optional(),
  worksFor: reference.optional(),
  knowsAbout: oneOrMore(text).optional(),
  address: personAddress.optional(),
  sameAs: z.array(httpUrl).min(1).optional(),
  imageUrl: link.optional(),
});

// 19. ItemList
export const itemListZodSchema = z.object({
  id: text.optional(),
  ...itemListShape,
}).superRefine((list, ctx) => checkItemList(list, ctx));

// 20. SoftwareSourceCode
export const softwareSourceCodeZodSchema = z.object({
  id: text.optional(),
  name: text,
  description: text.optional(),
  url: link.optional(),
  codeRepository: httpUrl.optional(),
  programmingLanguage: oneOrMore(text).optional(),
  license: text.optional(),
  author: references,
  subjectOf: references,
});

// 21. CreativeWork / CreativeWorkSeries
export const creativeWorkZodSchema = z.object({
  type: z.enum(['CreativeWork', 'CreativeWorkSeries']).optional(),
  id: text.optional(),
  name: text,
  description: text.optional(),
  url: link.optional(),
  inLanguage: text.optional(),
  about: references,
  creator: references,
  mainEntityOfPage: reference.optional(),
  hasPart: partReferences,
  ...ratingShape,
}).superRefine((data, ctx) => {
  checkAggregateRating(data, ctx);
});

// 22. Image (ImageObject with license metadata)
export const imageZodSchema = z.object({
  id: text.optional(),
  contentUrl: link,
  name: text.optional(),
  description: text.optional(),
  ...imageDetails,
  ...imageMetadataShape,
}).superRefine((data, ctx) => {
  if (IMAGE_METADATA_SOURCES.every((field) => data[field as keyof typeof data] === undefined)) {
    ctx.addIssue({
      code: 'custom',
      path: ['license'],
      message: 'Needs at least one of "creator", "creditText", "copyrightNotice" or "license"',
    });
  }
});

// 23. Posts, comments and answers (DiscussionForumPosting, QAPage)
const interactionStatistic = z.array(z.strictObject({
  type: z.enum(['Like', 'Dislike', 'View', 'Comment', 'Reply', 'Share']),
  count: z.number().int().nonnegative(),
})).min(1).optional();
// An author: a name, or an object with `name` (Google needs the name) and optional `url` and `id`.
const postAuthor = z.union([text, z.strictObject({
  name: text,
  type: authorType.optional(),
  url: link.optional(),
  id: text.optional(),
})]);
const postDates = {
  datePublished: dateOrStringSchema,
  dateModified: dateOrStringSchema.optional(),
};
const postBody = {
  text: text.optional(),
  image: oneOrMore(imageInput).optional(),
};
const commentCount = z.number().int().nonnegative().optional();
const commentObject = z.strictObject({
  id: text.optional(),
  author: postAuthor,
  ...postDates,
  ...postBody,
  url: link.optional(),
  creativeWorkStatus: z.literal('Deleted').optional(),
  commentCount,
  interactionStatistic,
  // Replies nest to any depth; the recursion needs a type that does not name the schema itself.
  get comment(): z.ZodOptional<z.ZodArray<z.ZodType<any>>> {
    return z.array(commentObject).min(1).optional();
  },
});

/** A post or comment has text or an image; the same goes for every reply nested in it. */
function requireContent(node: { text?: string; image?: unknown; comment?: any[] }, ctx: z.RefinementCtx, path: Array<string | number> = []) {
  if (node.text === undefined && node.image === undefined) {
    ctx.addIssue({ code: 'custom', path: [...path, 'text'], message: 'Needs "text" or "image"' });
  }
  node.comment?.forEach((reply, index) => requireContent(reply, ctx, [...path, 'comment', index]));
}

export const discussionForumPostingZodSchema = z.object({
  type: z.enum(['DiscussionForumPosting', 'SocialMediaPosting']).optional(),
  id: text.optional(),
  headline: recommended(text.optional(), 'headline'),
  author: postAuthor,
  ...postDates,
  ...postBody,
  url: recommended(link.optional(), 'url'),
  creativeWorkStatus: z.literal('Deleted').optional(),
  commentCount,
  interactionStatistic,
  isPartOf: reference.optional(),
  comment: z.array(commentObject).min(1).optional(),
}).superRefine((data, ctx) => {
  requireContent(data, ctx);
  notBefore(data, ctx, 'datePublished', 'dateModified');
});

// 24. QAPage (one question with user answers — not an FAQ)
const answerObject = z.strictObject({
  id: text.optional(),
  text,
  author: postAuthor.optional(),
  datePublished: dateOrStringSchema.optional(),
  dateModified: dateOrStringSchema.optional(),
  upvoteCount: z.number().int().nonnegative().optional(),
  url: link.optional(),
  image: oneOrMore(imageInput).optional(),
  commentCount,
  comment: z.array(commentObject).min(1).optional(),
});

export const qaPageZodSchema = z.object({
  id: text.optional(),
  question: z.strictObject({
    id: text.optional(),
    name: text,
    text: text.optional(),
    author: postAuthor.optional(),
    datePublished: dateOrStringSchema.optional(),
    dateModified: dateOrStringSchema.optional(),
    upvoteCount: z.number().int().nonnegative().optional(),
    // Defaults to the number of accepted and suggested answers.
    answerCount: z.number().int().nonnegative().optional(),
    commentCount,
    image: oneOrMore(imageInput).optional(),
    comment: z.array(commentObject).min(1).optional(),
    acceptedAnswer: oneOrMore(answerObject).optional(),
    suggestedAnswer: oneOrMore(answerObject).optional(),
  }),
}).superRefine(({ question }, ctx) => {
  const answers = [question.acceptedAnswer, question.suggestedAnswer].flat().filter((answer) => answer !== undefined).length;
  if (question.answerCount !== undefined && question.answerCount < answers) {
    ctx.addIssue({ code: 'custom', path: ['question', 'answerCount'], message: `Must be at least ${answers} (the number of answers given)` });
  }
  notBefore(question, ctx, 'datePublished', 'dateModified');
  question.comment?.forEach((reply, index) => requireContent(reply, ctx, ['question', 'comment', index]));
  for (const kind of ['acceptedAnswer', 'suggestedAnswer'] as const) {
    [question[kind]].flat().forEach((answer, index) => answer?.comment?.forEach((reply, replyIndex) => requireContent(reply, ctx, ['question', kind, index, 'comment', replyIndex])));
  }
});

// 25. Course (one course; in an ItemList it is a Google course list entry)
export const courseZodSchema = z.object({
  id: text.optional(),
  name: text,
  description: text,
  url: link.optional(),
  provider: recommended(reference.optional(), 'provider'),
  inLanguage: text.optional(),
  ...ratingShape,
}).superRefine((data, ctx) => {
  checkAggregateRating(data, ctx);
});

// 26. EmployerAggregateRating (users rate an employer on your site)
export const employerAggregateRatingZodSchema = z.object({
  id: text.optional(),
  itemReviewed: z.strictObject({
    type: text.optional(),
    name: text,
    id: text.optional(),
    url: link.optional(),
  }),
  ratingValue: z.number().min(0),
  ratingCount: positiveInt.optional(),
  reviewCount: positiveInt.optional(),
  bestRating: bestRatingInput.optional(),
  worstRating: worstRatingInput.optional(),
}).superRefine((data, ctx) => {
  if (data.ratingCount === undefined && data.reviewCount === undefined) {
    ctx.addIssue({ code: 'custom', path: ['ratingCount'], message: 'Needs "ratingCount" or "reviewCount"' });
  }
  checkRatingScale(data, ctx);
});

// 27. Review (a single review of an item, for review snippets)
export const REVIEWED_TYPES = [
  'Book', 'Course', 'CreativeWorkSeason', 'CreativeWorkSeries', 'Episode', 'Event', 'Game', 'HowTo', 'LocalBusiness',
  'MediaObject', 'Movie', 'MusicPlaylist', 'MusicRecording', 'Organization', 'Product', 'Recipe', 'SoftwareApplication',
] as const;

export const reviewZodSchema = z.object({
  id: text.optional(),
  itemReviewed: z.strictObject({
    type: z.enum(REVIEWED_TYPES),
    name: text,
    id: text.optional(),
    url: link.optional(),
  }),
  ...reviewShape,
}).superRefine(checkRatingScale);

// 28. Dataset (one DataDownload per download format)
const periodPoint = String.raw`\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01])(T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2})?)?)?)?`;
const temporalCoverage = z.string().regex(
  new RegExp(`^(${periodPoint}(/(${periodPoint}|\\.\\.))?|\\.\\./${periodPoint})$`),
  'Must be an ISO 8601 date or period like "2008", "1850/2024" or "2013-12-19/.."'
).refine((value) => {
  const [start, end] = value.split('/').map((point) => point.slice(0, 10));
  if (end === undefined || start === '..' || end === '..') return true;
  // Compare what both state: "2024" includes "2024-05".
  const length = Math.min(start.length, end.length);
  return start.slice(0, length) <= end.slice(0, length);
}, 'The end of the period must not be before its start');

export const datasetZodSchema = z.object({
  id: text.optional(),
  name: text,
  description: text.min(50, 'Google requires 50 to 5000 characters').max(5000, 'Google requires 50 to 5000 characters'),
  url: link.optional(),
  creator: recommended(references, 'creator'),
  isBasedOn: references,
  license: recommended(httpUrl.optional(), 'license'),
  spatialCoverage: oneOrMore(servedArea).optional(),
  temporalCoverage: temporalCoverage.optional(),
  distribution: recommended(z.array(z.strictObject({
    contentUrl: link,
    encodingFormat: z.string().regex(/^[a-z]+\/[a-z0-9.+-]+$/i, 'Must be a MIME type like "text/csv"'),
  })).min(1).optional(), 'distribution'),
});

// Component prop types (the components use these, so props and validation cannot drift apart).
export type ArticleProps = z.input<typeof articleZodSchema> & SitemapProps;
export type FAQProps = z.input<typeof faqZodSchema> & SitemapProps;
export type ProductProps = z.input<typeof productZodSchema> & SitemapProps;
export type LocalBusinessProps = z.input<typeof localBusinessZodSchema> & SitemapProps;
export type EventProps = z.input<typeof eventZodSchema> & SitemapProps;
export type OrganizationProps = z.input<typeof organizationZodSchema> & SitemapProps;
export type WebPageProps = z.input<typeof webPageZodSchema> & SitemapProps;
export type WebSiteProps = z.input<typeof webSiteZodSchema> & SitemapProps;
export type ProfilePageProps = z.input<typeof profilePageZodSchema> & SitemapProps;
export type JobPostingProps = z.input<typeof jobPostingZodSchema> & SitemapProps;
export type SoftwareAppProps = z.input<typeof softwareAppZodSchema> & SitemapProps;
export type CollectionPageProps = z.input<typeof collectionPageZodSchema> & SitemapProps;
export type BreadcrumbProps = z.input<typeof breadcrumbZodSchema> & SitemapProps;
export type AutoBreadcrumbProps = z.input<typeof autoBreadcrumbZodSchema> & SitemapProps;
export type RecipeProps = z.input<typeof recipeZodSchema> & SitemapProps;
export type VideoProps = z.input<typeof videoZodSchema> & SitemapProps;
export type ServiceProps = z.input<typeof serviceZodSchema> & SitemapProps;
export type PersonProps = z.input<typeof personZodSchema> & SitemapProps;
export type ItemListProps = z.input<typeof itemListZodSchema> & SitemapProps;
export type SoftwareSourceCodeProps = z.input<typeof softwareSourceCodeZodSchema> & SitemapProps;
export type CreativeWorkProps = z.input<typeof creativeWorkZodSchema> & SitemapProps;
export type ImageProps = z.input<typeof imageZodSchema> & SitemapProps;
export type DiscussionForumPostingProps = z.input<typeof discussionForumPostingZodSchema> & SitemapProps;
export type QAPageProps = z.input<typeof qaPageZodSchema> & SitemapProps;
export type CourseProps = z.input<typeof courseZodSchema> & SitemapProps;
export type EmployerAggregateRatingProps = z.input<typeof employerAggregateRatingZodSchema> & SitemapProps;
export type ReviewProps = z.input<typeof reviewZodSchema> & SitemapProps;
export type DatasetProps = z.input<typeof datasetZodSchema> & SitemapProps;

// ---------------------------------------------------------------------------
// Integration options
// ---------------------------------------------------------------------------

/** Kinds of website `siteProfile` knows; the expectations per kind live in web-checks. */
export const SITE_PROFILES = ['company', 'local_business', 'blog', 'shop', 'software', 'agency', 'docs', 'event', 'association', 'person', 'none'] as const;
const siteProfileType = z.enum(SITE_PROFILES);

export const structuredDataOptionsSchema = z.strictObject({
  siteUrl: httpUrl.optional(),
  useGraph: z.boolean().optional(),
  generateMeta: z.boolean().optional(),
  siteName: text.optional(),
  locale: z.string().regex(/^[a-z]{2}[-_][A-Z]{2}$/, 'Must be a locale like "de_DE"').optional(),
  twitterSite: z.string().regex(/^@\w{1,15}$/, 'Must be a handle like "@example"').optional(),
  twitterCreator: z.string().regex(/^@\w{1,15}$/, 'Must be a handle like "@example"').optional(),
  warnOnMissingRecommended: z.boolean().optional(),
  siteProfile: z.union([siteProfileType, z.strictObject({ type: siteProfileType, ignore: z.array(text).optional() })]).optional(),
  timeZone: z.string().refine((zone) => {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: zone });
      return true;
    } catch {
      return false;
    }
  }, 'Must be an IANA time zone like "Europe/Berlin"').optional(),
  defaultLocalBusiness: localBusinessZodSchema.strict().optional(),
  defaultArticlePublisher: z.strictObject({
    name: text,
    logo: z.strictObject({ url: link }).optional(),
    id: text.optional(),
  }).optional(),
  defaultBrand: z.union([text, brandObject]).optional(),
  defaultShippingDetails: shippingDetailsSchema.optional(),
  defaultReturnPolicy: returnPolicySchema.optional(),
});

export type StructuredDataOptions = z.input<typeof structuredDataOptionsSchema>;

// ---------------------------------------------------------------------------
// Recommended fields
// ---------------------------------------------------------------------------

export interface RecommendedWarning {
  field: string;
  message: string;
}

// Keys use schema.org @type names for consistency with JSON-LD output.
// Article, BlogPosting, NewsArticle all share the same schema.
const schemaMap = {
  Article: articleZodSchema,
  BlogPosting: articleZodSchema,
  NewsArticle: articleZodSchema,
  FAQPage: faqZodSchema,
  Product: productZodSchema,
  LocalBusiness: localBusinessZodSchema,
  Event: eventZodSchema,
  Organization: organizationZodSchema,
  WebPage: webPageZodSchema,
  WebSite: webSiteZodSchema,
  ProfilePage: profilePageZodSchema,
  JobPosting: jobPostingZodSchema,
  SoftwareApplication: softwareAppZodSchema,
  WebApplication: softwareAppZodSchema,
  MobileApplication: softwareAppZodSchema,
  CollectionPage: collectionPageZodSchema,
  BreadcrumbList: breadcrumbZodSchema,
  Recipe: recipeZodSchema,
  VideoObject: videoZodSchema,
  Service: serviceZodSchema,
  Person: personZodSchema,
  ItemList: itemListZodSchema,
  SoftwareSourceCode: softwareSourceCodeZodSchema,
  CreativeWork: creativeWorkZodSchema,
  CreativeWorkSeries: creativeWorkZodSchema,
  ImageObject: imageZodSchema,
  DiscussionForumPosting: discussionForumPostingZodSchema,
  SocialMediaPosting: discussionForumPostingZodSchema,
  QAPage: qaPageZodSchema,
  Course: courseZodSchema,
  EmployerAggregateRating: employerAggregateRatingZodSchema,
  Review: reviewZodSchema,
  Dataset: datasetZodSchema,
} as const;

export type SchemaType = keyof typeof schemaMap;

function recommendedEntries(schema: z.ZodObject, key: 'recommended' | 'produces' = 'recommended'): Array<{ prop: string; output: string }> {
  return Object.entries(schema.shape).flatMap(([prop, field]) => {
    const output = z.globalRegistry.get(field as z.ZodType)?.[key];
    return typeof output === 'string' ? [{ prop, output }] : [];
  });
}

/** Recommended schema.org properties (dot paths) per @type, derived from the component schemas. */
export const RECOMMENDED_FIELDS: Record<string, string[]> = Object.fromEntries(
  Object.entries(schemaMap)
    .map(([type, schema]): [string, string[]] => [type, [...new Set(recommendedEntries(schema).map((e) => e.output))]])
    .filter(([, fields]) => fields.length > 0)
);

function hasPath(item: Record<string, any>, path: string): boolean {
  let value: any = item;
  for (const key of path.split('.')) {
    if (value == null) return false;
    value = value[key];
  }
  return value != null;
}

/** Recommended schema.org properties missing on a JSON-LD item (empty for types without any). */
export function missingRecommended(item: Record<string, any>): string[] {
  const types = withLocalBusiness((Array.isArray(item['@type']) ? item['@type'] : [item['@type']]).filter((t): t is string => typeof t === 'string'));
  const fields = new Set(types.flatMap((type) => RECOMMENDED_FIELDS[type] ?? []));
  const missing = [...fields].filter((path) => !hasPath(item, path));
  if (item.isAccessibleForFree === false && !hasPaywalledPart(item)) missing.push('hasPart (WebPageElement with cssSelector for the paywalled section)');
  return missing;
}


/** Props the components fill from integration options when they are not passed. */
function propsFromOptions(type: SchemaType, options: StructuredDataOptions): Record<string, unknown> {
  switch (type) {
    case 'Article':
    case 'BlogPosting':
    case 'NewsArticle':
      return { publisherName: options.defaultArticlePublisher?.name, publisherLogo: options.defaultArticlePublisher?.logo?.url };
    case 'Product':
      return { brand: options.defaultBrand };
    case 'LocalBusiness':
      return { ...options.defaultLocalBusiness };
    default:
      return {};
  }
}

/**
 * Recommended props missing from `data`. A schema.org property counts as covered when any
 * prop producing it is set (e.g. `offers` instead of `price` + `priceCurrency`) or when the
 * given integration `options` provide a default for it.
 */
export function validateRecommended(
  type: SchemaType,
  data: Record<string, unknown>,
  options: StructuredDataOptions = {}
): RecommendedWarning[] {
  const schema = schemaMap[type];
  const defaults = propsFromOptions(type, options);
  const isSet = (prop: string) => (data[prop] ?? defaults[prop]) != null;
  const covered = new Set(
    [...recommendedEntries(schema), ...recommendedEntries(schema, 'produces')]
      .filter(({ prop }) => isSet(prop))
      .map(({ output }) => output)
  );
  return recommendedEntries(schema)
    .filter(({ output }) => !covered.has(output))
    .map(({ prop }) => ({
      field: prop,
      message: `${type} should include "${prop}" for better search engine presentation`,
    }));
}
