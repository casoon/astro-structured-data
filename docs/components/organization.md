---
title: OrganizationSchema
description: Outputs an Organization with logo, profiles and contact data, typically once in the base layout or on the about page.
order: 10
---

`OrganizationSchema` produces an [`Organization`](https://schema.org/Organization): the company,
publisher or project behind the site, with its logo, profile links (`sameAs`) and contact data.
Google uses it for the logo and details of the organization in Search; see [Google:
Organization](https://developers.google.com/search/docs/appearance/structured-data/organization).
For a business with a physical location and opening hours, use
[`LocalBusinessSchema`](../local-business/) instead.

Name and logo can come from the `defaultArticlePublisher` integration option, which
`ArticleSchema`, `WebPageSchema` and `JobPostingSchema` also use, so the organization is
configured in one place.

## Example

```astro
---
// src/pages/about.astro
import Layout from '../layouts/Layout.astro';
import { OrganizationSchema } from '@casoon/astro-structured-data/components';
---
<Layout title="About us">
  <OrganizationSchema
    name="Example GmbH"
    url="https://example.com"
    logoUrl="/logo.png"
    sameAs={['https://github.com/example', 'https://www.linkedin.com/company/example']}
    telephone="+49 30 1234567"
    email="info@example.com"
    address={{
      streetAddress: 'Hauptstraße 1',
      addressLocality: 'Berlin',
      postalCode: '10115',
      addressCountry: 'DE',
    }}
  />
</Layout>
```

## Output

```json
{
  "@context": "https://schema.org",
  "@type": "Organization",
  "name": "Example GmbH",
  "url": "https://example.com",
  "logo": {
    "@type": "ImageObject",
    "url": "https://example.com/logo.png"
  },
  "sameAs": [
    "https://github.com/example",
    "https://www.linkedin.com/company/example"
  ],
  "telephone": "+49 30 1234567",
  "email": "info@example.com",
  "address": {
    "@type": "PostalAddress",
    "streetAddress": "Hauptstraße 1",
    "addressLocality": "Berlin",
    "postalCode": "10115",
    "addressCountry": "DE"
  }
}
```

A root-relative logo path is completed with `siteUrl`.

## Using the configured publisher

With the publisher configured once, the component needs no name or logo. Add `id` to the
option and `ArticleSchema`, `WebPageSchema` and `JobPostingSchema` carry the same `@id` on
their publisher (or hiring organization), linking all of them to this item:

```js
// astro.config.mjs
structuredData({
  siteUrl: 'https://example.com',
  defaultArticlePublisher: { name: 'Example Media', logo: { url: '/logo.png' } },
})
```

```astro
<OrganizationSchema sameAs={['https://github.com/example']} />
```

```json
{
  "@context": "https://schema.org",
  "@type": "Organization",
  "name": "Example Media",
  "url": "https://example.com",
  "logo": {
    "@type": "ImageObject",
    "url": "https://example.com/logo.png"
  },
  "sameAs": [
    "https://github.com/example"
  ]
}
```

## Props

| Prop | Type | Required | Default/fallback | Description |
| --- | --- | --- | --- | --- |
| `name` | `string` | Yes, unless configured | `defaultArticlePublisher.name` | Name of the organization. |
| `alternateName` | `string \| string[]` | No | – | Other names, e.g. a short form or former name. |
| `legalName` | `string` | No | – | Registered legal name. |
| `description` | `string` | No | – | Short description of the organization. |
| `id` | `string` | No | `defaultArticlePublisher.id`, unless `name` is set | Output as `@id`, e.g. `https://example.com/#organization`, so other items can reference this organization. |
| `url` | `string` (absolute http(s) URL) | No | `siteUrl` | Website of the organization. |
| `logoUrl` | `string` (absolute URL or `/path`) | No | `defaultArticlePublisher.logo.url`; omitted if neither is set | Logo, output as an `ImageObject`. |
| `logoWidth`, `logoHeight` | `number` (positive integer) | No | – | Pixel size of the logo, output as `width` and `height` of the `ImageObject`. |
| `foundingDate` | `string \| Date` (ISO 8601) | No | – | Founding date. |
| `vatID` | `string` | No | – | VAT identification number. |
| `taxID` | `string` | No | – | Tax number. |
| `knowsAbout` | `string \| string[]` | No | – | Topics the organization is competent in. |
| `areaServed` | `string`, `{ type?, name, id?, url? }` or an array of both | No | – | Area the organization serves: a place name as text, or a place with `type` `'Place'` (default), `'AdministrativeArea'`, `'City'`, `'State'` or `'Country'`. |
| `contactPoint` | `{ contactType, telephone?, email?, availableLanguage?, areaServed? }` or an array | No | – | Contact points, output as `ContactPoint`, e.g. `contactType: 'customer service'`. `availableLanguage` and `areaServed` take a string or a list. |
| `sameAs` | `string[]` (absolute http(s) URLs) | No (recommended) | – | Profiles of the same organization elsewhere (social networks, Wikipedia, GitHub). |
| `telephone` | `string` | No (recommended) | – | Phone number, e.g. `+49 30 1234567`. |
| `email` | `string` (email address) | No (recommended) | – | Contact email address. |
| `address` | `{ streetAddress, addressLocality, addressRegion?, postalCode, addressCountry }` (all `string`) | No (recommended) | – | Postal address, output as a `PostalAddress`. |
| `founder` | `{ type?, id?, name?, headline?, url? }` or an array | No | – | Founder, usually a `PersonSchema` node (`type` falls back to `Person`); needs `id` or `url` |
| `parentOrganization` | `{ type?, id?, name?, headline?, url? }` | No | – | Reference by `id` or `url`; `type` is free text, default `'Organization'` |
| `subOrganization` | `{ type?, id?, name?, headline?, url? }` or an array | No | – | Reference by `id` or `url`; `type` is free text, default `'Organization'` |
| `ratingValue` | `number` (0 up to `bestRating`) or `string` | No | – | Average rating: a number, a percentage (`"60%"`) or a fraction (`"6/10"`, `"6 / 10"`). Needs `reviewCount` or `ratingCount`; output as `aggregateRating` |
| `reviewCount` | `number` (positive integer) | No | – | Number of reviews; `reviewCount` or `ratingCount` is required with `ratingValue` |
| `ratingCount` | `number` (positive integer) | No | – | Number of ratings, alternative or addition to `reviewCount` |
| `bestRating` | `number` (positive) | No | – | Highest value of the scale of a numeric `ratingValue`; 5 applies when not set. Only with `ratingValue` |
| `worstRating` | `number` | No | – | Lowest value of the scale; below `bestRating`. Only with `ratingValue` |
| `reviews` | `Review[]` | No | – | Individual reviews (at least one), shaped as in [`ProductSchema`](../product/#reviews); output as `review`. See the note on self-serving reviews below |
| `meta` | `boolean` | No | `true` | `false` keeps this schema out of `generateMeta`: it never drives title, description or image. The JSON-LD is unchanged. See [Meta tags](../../guides/meta-tags/). |
| `changefreq` | `'always' \| 'hourly' \| 'daily' \| 'weekly' \| 'monthly' \| 'yearly' \| 'never'` | No | – | Sitemap hint, see [Sitemap hints](../../guides/meta-tags/#sitemap-hints). |
| `priority` | `number` (0–1) | No | – | Sitemap hint. |

## Rules

- A name is required, from the prop or from `defaultArticlePublisher.name`. With neither, the
  build fails with "Missing organization name: set the "name" prop or
  defaultArticlePublisher.name". No placeholder name is invented.
- `url` must be an absolute `http(s)` URL; `logoUrl` may also be a root-relative path.
- Every `sameAs` entry must be an absolute `http(s)` URL; an empty list is rejected.
- `email` must be a valid email address.
- `address` needs `streetAddress`, `addressLocality`, `postalCode` and `addressCountry`;
  `addressRegion` is optional. Other keys are rejected.
- Recommended fields: `sameAs`, `telephone`, `email`, `address`. Each missing one produces a
  warning after the build (see [Validation](../../guides/validation/)).
- `ratingValue` comes with `reviewCount` or `ratingCount` (or neither). A numeric `ratingValue` is not above
  `bestRating` (5 when not set) and not below `worstRating` (0 when not set, so a rating of 0 stays valid);
  `worstRating` is below `bestRating`. A percentage or fraction (`"60%"`, `"6/10"`) carries its own scale and
  excludes `bestRating` and `worstRating`.
  Each review needs `authorName` (under 100 characters), `reviewBody` and `ratingValue` on the same scale rules.

**Self-serving reviews:** an organization that marks up reviews about itself, which it controls
or curates (also embedded reviews from third-party widgets), makes the page ineligible for
Google's review stars. Use `ratingValue` and `reviews` only for ratings that users leave on your
site. To rate another company as an employer, use
[`EmployerAggregateRatingSchema`](../employer-aggregate-rating/). See [Google: Review
snippet](https://developers.google.com/search/docs/appearance/structured-data/review-snippet).

An Organization never drives the page's meta tags.
