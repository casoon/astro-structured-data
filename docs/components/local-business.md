---
title: LocalBusinessSchema
description: Outputs a LocalBusiness or one of its subtypes with address, coordinates, opening hours and contact data; use it for shops, offices and other businesses with a physical location.
order: 4
---

`LocalBusinessSchema` describes a business that customers visit or contact locally. It
outputs a [`LocalBusiness`](https://schema.org/LocalBusiness) with
[`PostalAddress`](https://schema.org/PostalAddress) and
[`GeoCoordinates`](https://schema.org/GeoCoordinates), and targets Google's
[local business details](https://developers.google.com/search/docs/appearance/structured-data/local-business)
(address, opening hours and phone number in the knowledge panel and on Maps). With `type`,
it outputs a more specific subtype such as `Bakery`, `Physiotherapy` or `AutoDealer`.

Business data rarely changes between pages, so it usually lives in the integration option
`defaultLocalBusiness`. Every prop falls back to it individually.

## Usage

```js
// astro.config.mjs
structuredData({
  siteUrl: 'https://example.com',
  defaultLocalBusiness: {
    name: 'Example Bakery',
    url: 'https://example.com',
    telephone: '+49 30 1234567',
    imageUrl: '/images/storefront.jpg',
    priceRange: '€€',
    address: {
      streetAddress: 'Hauptstraße 42',
      addressLocality: 'Berlin',
      postalCode: '10119',
      addressCountry: 'DE',
    },
    geo: { latitude: 52.5321, longitude: 13.4105 },
    openingHours: ['Mo-Fr 07:00-18:00', 'Sa 08:00-14:00'],
    sameAs: ['https://www.instagram.com/examplebakery'],
  },
})
```

```astro
---
// src/pages/index.astro (or the base layout)
import { LocalBusinessSchema } from '@casoon/astro-structured-data/components';
---
<LocalBusinessSchema />
```

## Output

```json
{
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  "name": "Example Bakery",
  "url": "https://example.com",
  "image": "https://example.com/images/storefront.jpg",
  "telephone": "+49 30 1234567",
  "priceRange": "€€",
  "address": {
    "@type": "PostalAddress",
    "streetAddress": "Hauptstraße 42",
    "addressLocality": "Berlin",
    "postalCode": "10119",
    "addressCountry": "DE"
  },
  "geo": {
    "@type": "GeoCoordinates",
    "latitude": 52.5321,
    "longitude": 13.4105
  },
  "openingHours": [
    "Mo-Fr 07:00-18:00",
    "Sa 08:00-14:00"
  ],
  "sameAs": [
    "https://www.instagram.com/examplebakery"
  ]
}
```

Fields that are neither passed nor configured are left out. `imageUrl` is output as `image`;
a root-relative path is completed with `siteUrl`.

## Branch pages

Props override the defaults one by one. A branch page passes what differs and inherits the
rest:

```astro
---
// src/pages/locations/[branch].astro
import { getEntry } from 'astro:content';
import { LocalBusinessSchema } from '@casoon/astro-structured-data/components';

const branch = await getEntry('branches', Astro.params.branch);
---
<LocalBusinessSchema
  name={branch.data.name}
  telephone={branch.data.telephone}
  address={branch.data.address}
  geo={branch.data.geo}
  openingHours={branch.data.openingHours}
/>
```

For the Potsdam branch (`name: 'Example Bakery Potsdam'`, `addressRegion: 'Brandenburg'`, own
phone number, coordinates and opening hours):

```json
{
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  "name": "Example Bakery Potsdam",
  "url": "https://example.com",
  "image": "https://example.com/images/storefront.jpg",
  "telephone": "+49 331 987654",
  "priceRange": "€€",
  "address": {
    "@type": "PostalAddress",
    "streetAddress": "Brandenburger Straße 5",
    "addressLocality": "Potsdam",
    "addressRegion": "Brandenburg",
    "postalCode": "14467",
    "addressCountry": "DE"
  },
  "geo": {
    "@type": "GeoCoordinates",
    "latitude": 52.4009,
    "longitude": 13.0591
  },
  "openingHours": [
    "Mo-Sa 07:00-14:00"
  ],
  "sameAs": [
    "https://www.instagram.com/examplebakery"
  ]
}
```

`url`, `image`, `priceRange` and `sameAs` come from `defaultLocalBusiness`. An object prop
such as `address` replaces the configured object as a whole; its fields are not merged with
the default address.

## Business type

`type` sets a schema.org subtype of `LocalBusiness`, such as `Bakery`, `HairSalon`,
`Physiotherapy`, `MedicalClinic`, `AutoDealer` or `HomeAndConstructionBusiness`. Only the
LocalBusiness subtypes defined in schema.org are accepted; a type that does not exist there,
such as `WebDesignCompany`, fails the build. The default is `LocalBusiness`.

```js
defaultLocalBusiness: {
  type: 'Bakery',
  name: 'Example Bakery',
  // …
}
```

Meta tags, the recommended-field report and the dev toolbar handle a subtype like
`LocalBusiness`.

## Rating and offer catalog

`ratingValue` and `reviewCount` (or `ratingCount`) are output as an `AggregateRating` and only come together;
`bestRating` and `worstRating` set another scale than 1–5.
`offerCatalog` lists the services or products of the business as a `hasOfferCatalog`:

```js
defaultLocalBusiness: {
  // …
  ratingValue: 4.6,
  reviewCount: 118,
  offerCatalog: {
    name: 'Services',
    items: [
      { name: 'Bread and rolls', url: '/range/bread/' },
      { name: 'Wedding cakes', description: 'Made to order', url: '/range/cakes/' },
    ],
  },
}
```

An item can carry `offers` with the same shape as on [`ServiceSchema`](../service/), for
example a price range via `priceSpecification`; they are output on the offered service as
`itemOffered.offers`.

```json
"aggregateRating": { "@type": "AggregateRating", "ratingValue": 4.6, "reviewCount": 118 },
"hasOfferCatalog": {
  "@type": "OfferCatalog",
  "name": "Services",
  "itemListElement": [
    { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "Bread and rolls", "url": "https://example.com/range/bread/" } },
    { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "Wedding cakes", "description": "Made to order", "url": "https://example.com/range/cakes/" } }
  ]
}
```

Items are a `Service` unless `type: 'Product'` is set. Google does not show review stars for
a business that publishes ratings about itself; the rating is still valid schema.org data.

## Service area and founder

`areaServed` names where the business works, `founder` points to the person who founded it,
usually by the `@id` of a `Person` node output elsewhere on the site:

```js
defaultLocalBusiness: {
  // …
  areaServed: [
    { type: 'City', name: 'Rostock' },
    { type: 'State', name: 'Mecklenburg-Vorpommern' },
  ],
  founder: { id: 'https://example.com/#person' },
}
```

```json
"areaServed": [
  { "@type": "City", "name": "Rostock" },
  { "@type": "State", "name": "Mecklenburg-Vorpommern" }
],
"founder": { "@type": "Person", "@id": "https://example.com/#person" }
```

A city page can pass its own `areaServed` and keep everything else from the defaults.

## Organization and business in one node

A business that is also the organization behind the site needs only one node. Give it the
`@id` other nodes refer to, a `ProfessionalService` (or another subtype) as `type`, and the
identity data of an organization:

```js
defaultLocalBusiness: {
  type: 'ProfessionalService',
  id: 'https://example.com/#organization',
  name: 'ACME',
  alternateName: 'ACME Software',
  legalName: 'ACME GmbH',
  logoUrl: '/logo.png',
  vatID: 'DE123456789',
  knowsAbout: ['Astro', 'SEO'],
  contactPoint: { contactType: 'customer service', telephone: '+49 381 123456' },
}
```

```json
"@type": "ProfessionalService",
"@id": "https://example.com/#organization",
"name": "ACME",
"alternateName": "ACME Software",
"legalName": "ACME GmbH",
"logo": { "@type": "ImageObject", "url": "https://example.com/logo.png" },
"vatID": "DE123456789",
"knowsAbout": ["Astro", "SEO"],
"contactPoint": { "@type": "ContactPoint", "contactType": "customer service", "telephone": "+49 381 123456" }
```

Services, people and pages then refer to this `@id` as `provider`, `worksFor` or `publisher`.

## Props

| Prop | Type | Required | Default / fallback | Description |
| --- | --- | --- | --- | --- |
| `type` | LocalBusiness subtype | No | `defaultLocalBusiness.type`, else `'LocalBusiness'` | Output as `@type`, e.g. `'Bakery'` or `'Physiotherapy'`; only schema.org subtypes of LocalBusiness |
| `name` | `string` | Yes, unless configured | `defaultLocalBusiness.name` | Business name |
| `id` | `string` | No | `defaultLocalBusiness.id`, unless `name` is set | Output as `@id`, so other items can reference the business |
| `url` | `string` (absolute URL) | No (recommended) | `defaultLocalBusiness.url` | Business website |
| `description` | `string` | No | `defaultLocalBusiness.description` | Short description |
| `alternateName` | `string \| string[]` | No | `defaultLocalBusiness.alternateName` | Other names, e.g. a former name |
| `legalName` | `string` | No | `defaultLocalBusiness.legalName` | Registered legal name |
| `logoUrl` | `string` (URL or `/path`) | No | `defaultLocalBusiness.logoUrl` | Logo, output as `logo` (`ImageObject`) |
| `logoWidth`, `logoHeight` | `number` (positive integer) | No | `defaultLocalBusiness.logoWidth`, `.logoHeight` | Pixel size of the logo, output as `width` and `height` of the `ImageObject` |
| `vatID` | `string` | No | `defaultLocalBusiness.vatID` | VAT identification number |
| `taxID` | `string` | No | `defaultLocalBusiness.taxID` | Tax number |
| `knowsAbout` | `string \| string[]` | No | `defaultLocalBusiness.knowsAbout` | Topics the business is competent in |
| `contactPoint` | `{ contactType, telephone?, email?, availableLanguage?, areaServed? }` or an array | No | `defaultLocalBusiness.contactPoint` | Contact points, same shape as on [`OrganizationSchema`](../organization/) |
| `imageUrl` | `string` (URL or `/path`) | No (recommended) | `defaultLocalBusiness.imageUrl` | Photo of the business, output as `image` |
| `telephone` | `string` | No (recommended) | `defaultLocalBusiness.telephone` | Phone number, ideally with country code |
| `email` | `string` (email address) | No | `defaultLocalBusiness.email` | Contact email |
| `priceRange` | `string` | No | `defaultLocalBusiness.priceRange` | Price level, e.g. `'€€'` or `'10-30 EUR'` |
| `address` | `PostalAddress` | No (recommended) | `defaultLocalBusiness.address` | `{ streetAddress, addressLocality, addressRegion?, postalCode, addressCountry }` |
| `geo` | `{ latitude: number; longitude: number }` | No (recommended) | `defaultLocalBusiness.geo` | Coordinates; latitude −90 to 90, longitude −180 to 180 |
| `openingHours` | `string[]` | No (recommended) | `defaultLocalBusiness.openingHours` | Opening hours in schema.org format, at least one entry |
| `openingHoursSpecification` | `{ dayOfWeek, opens, closes }[]` | No | `defaultLocalBusiness.openingHoursSpecification` | Opening hours as `OpeningHoursSpecification`: `dayOfWeek` is `'Monday'` … `'Sunday'` or a list of them, `opens` / `closes` are `HH:MM` (24h). Also satisfies the recommended `openingHours` |
| `sameAs` | `string[]` (absolute URLs) | No (recommended) | `defaultLocalBusiness.sameAs` | Profiles of the business elsewhere (Google Business Profile, social media), at least one entry |
| `areaServed` | `string`, `{ type?, name, id?, url? }` or an array of both | No | `defaultLocalBusiness.areaServed` | Area the business serves: a place name as text, or a place with `type` `'Place'` (default), `'AdministrativeArea'`, `'City'`, `'State'` or `'Country'` |
| `founder` | `{ type?, id?, name?, headline?, url? }` or an array | No | `defaultLocalBusiness.founder` | Reference by `id` or `url`; `type` is free text, default `'Person'` |
| `ratingValue` | `number` (0 up to `bestRating`) or `string` | No | `defaultLocalBusiness.ratingValue` | Average rating: a number, a percentage (`"60%"`) or a fraction (`"6/10"`, `"6 / 10"`). Needs `reviewCount` or `ratingCount`; output as `aggregateRating` |
| `reviewCount` | `number` (positive integer) | No | `defaultLocalBusiness.reviewCount` | Number of reviews; `reviewCount` or `ratingCount` is required with `ratingValue` |
| `ratingCount` | `number` (positive integer) | No | `defaultLocalBusiness.ratingCount` | Number of ratings, alternative or addition to `reviewCount` |
| `bestRating` | `number` (positive) | No | `defaultLocalBusiness.bestRating` | Highest value of the scale of a numeric `ratingValue`; 5 applies when not set. Only with `ratingValue` |
| `worstRating` | `number` | No | `defaultLocalBusiness.worstRating` | Lowest value of the scale; below `bestRating`. Only with `ratingValue` |
| `reviews` | `Review[]` | No | `defaultLocalBusiness.reviews` | Individual reviews (at least one), shaped as in [`ProductSchema`](../product/#reviews); output as `review`. See the note on self-serving reviews below |
| `offerCatalog` | `{ name, items: { name, description?, url?, type?, offers? }[] }` | No | `defaultLocalBusiness.offerCatalog` | Services or products as `hasOfferCatalog`; `type` is `'Service'` (default) or `'Product'`, `offers` as on `ServiceSchema`, at least one item |
| `parentOrganization` | `{ type?, id?, name?, headline?, url? }` | No | – | Reference by `id` or `url`; `type` is free text, default `'Organization'` |
| `subOrganization` | `{ type?, id?, name?, headline?, url? }` or an array | No | – | Reference by `id` or `url`; `type` is free text, default `'Organization'` |
| `meta` | `boolean` | No | `true` | `false` keeps this schema out of `generateMeta`: it never drives title, description or image. The JSON-LD is unchanged. See [Meta tags](../../guides/meta-tags/). |
| `changefreq`, `priority` | sitemap hints | No | – | See [Meta tags and sitemap hints](../../guides/meta-tags/) |

"URL or `/path`" means an absolute `http(s)` URL or a root-relative path. In `address`, all
fields except `addressRegion` are required and no other fields are allowed; `geo` allows only
`latitude` and `longitude`.

## Rich result

Google uses the business for local business details only with an `address`, from the prop or
from `defaultLocalBusiness.address`. Without it the markup stays valid, the build log says that
Google shows no local business result, and the page gets none. The component does not require
an address, because a business without a public location (a service area business, see
`areaServed`) can still describe itself.

## Rules

Violations fail the build (see [Validation](../../guides/validation/)):

- A name is required after merging: without a `name` prop and without
  `defaultLocalBusiness.name` the build fails with
  `Missing business name: set the "name" prop or defaultLocalBusiness.name`.
- `openingHours` entries use the schema.org format: day or day range, comma-separated, then
  an optional time range, e.g. `'Mo-Fr 09:00-18:00'`, `'Sa 10:00-14:00'`,
  `'Mo,We,Fr 08:00-12:00'`, `'Su'`. Days are `Mo`, `Tu`, `We`, `Th`, `Fr`, `Sa`, `Su`; times
  are `HH:MM` with hours `00` to `24`.
- `type` must be `LocalBusiness` or one of its subtypes in schema.org.
- `ratingValue` and `reviewCount` only together, from the props or from the defaults.
- Each review needs `authorName` (under 100 characters), `reviewBody` and `ratingValue` (not above `bestRating`, default 5). A numeric aggregate `ratingValue` follows the same scale rules; a percentage or fraction excludes `bestRating` and `worstRating`.

Google shows review stars for a local business only when the reviews come from real users and
the business does not control them: ratings and reviews that the business collects or curates
about itself (also embedded Google Business or Facebook reviews through a widget) make the page
ineligible. Mark up `reviews` and `ratingValue` only when users post them on your site. See
[Google: Review snippet](https://developers.google.com/search/docs/appearance/structured-data/review-snippet).
- `url` and `sameAs` entries must be absolute `http(s)` URLs; `email` must be a valid email
  address.
- Text fields must not be empty.

`defaultLocalBusiness` is validated against the same rules when the integration is created,
with all fields optional and unknown keys rejected (see
[Integration options](../../reference/options/)).

Recommended fields (`url`, `image`, `telephone`, `address`, `geo`, `openingHours`, `sameAs`)
are reported after the build when missing, unless `warnOnMissingRecommended` is off. Values
from `defaultLocalBusiness` count.
