---
title: SoftwareAppSchema
description: Outputs a SoftwareApplication, WebApplication or MobileApplication with price and rating, for the landing page of an app or tool.
order: 14
---

`SoftwareAppSchema` produces a
[`SoftwareApplication`](https://schema.org/SoftwareApplication): an app or program with its
platform, category, price and rating. Use it on the page that presents the application. Google
can show software apps with rating and price in Search; see [Google: Software
app](https://developers.google.com/search/docs/appearance/structured-data/software-app).

## Example

```astro
---
// src/pages/app.astro
import Layout from '../layouts/Layout.astro';
import { SoftwareAppSchema } from '@casoon/astro-structured-data/components';
---
<Layout title="Example Notes">
  <SoftwareAppSchema
    name="Example Notes"
    description="Markdown notes that sync across devices."
    url="https://example.com/app/"
    operatingSystem="Windows, macOS, Linux"
    applicationCategory="ProductivityApplication"
    price="0"
    priceCurrency="EUR"
    ratingValue={4.6}
    reviewCount={182}
  />
</Layout>
```

## Output

```json
{
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "name": "Example Notes",
  "description": "Markdown notes that sync across devices.",
  "url": "https://example.com/app/",
  "operatingSystem": "Windows, macOS, Linux",
  "applicationCategory": "ProductivityApplication",
  "offers": {
    "@type": "Offer",
    "price": "0",
    "priceCurrency": "EUR"
  },
  "aggregateRating": {
    "@type": "AggregateRating",
    "ratingValue": 4.6,
    "reviewCount": 182
  }
}
```

`price` and `priceCurrency` become an `Offer`, `ratingValue` and `reviewCount` an
`AggregateRating`. Values keep their type: `price="0"` is output as the string `"0"`,
`price={0}` as the number `0`. Fields you leave out are omitted; `operatingSystem` and
`applicationCategory` are never filled in with defaults.

## Props

| Prop | Type | Required | Default/fallback | Description |
| --- | --- | --- | --- | --- |
| `id` | `string` | No | – | Output as the app's `@id`, so other nodes can reference it |
| `type` | `'SoftwareApplication' \| 'WebApplication' \| 'MobileApplication'` | No | `'SoftwareApplication'` | The `@type` of the node. |
| `name` | `string` | Yes | – | Name of the application. |
| `description` | `string` | No (recommended) | – | Short description. |
| `url` | `string` (absolute http(s) URL) | No (recommended) | – | Page of the application or where to get it. |
| `operatingSystem` | `string` | No (recommended) | – | Supported platforms, e.g. `'Web'` or `'Windows, macOS, Linux'`. |
| `applicationCategory` | `string` | No (recommended) | – | Category, e.g. `'BusinessApplication'`, `'GameApplication'`, `'DeveloperApplication'`. |
| `inLanguage` | `string` | No | – | Language of the application, e.g. `'de-DE'`. |
| `price` | `number \| string` (e.g. `0`, `'19.99'`) | No (recommended) | – | Price. Use `0` for free apps. Requires `priceCurrency`. |
| `priceCurrency` | `string` (ISO 4217, e.g. `EUR`) | No (recommended) | – | Currency of the price. Requires `price`. |
| `ratingValue` | `number` (0 up to `bestRating`) or `string` | No (recommended) | – | Average rating: a number, a percentage (`"60%"`) or a fraction (`"6/10"`, `"6 / 10"`). Needs `reviewCount` or `ratingCount`; output as `aggregateRating` |
| `reviewCount` | `number` (positive integer) | No (recommended) | – | Number of reviews; `reviewCount` or `ratingCount` is required with `ratingValue` |
| `ratingCount` | `number` (positive integer) | No | – | Number of ratings, alternative or addition to `reviewCount` |
| `bestRating` | `number` (positive) | No | – | Highest value of the scale of a numeric `ratingValue`; 5 applies when not set. Only with `ratingValue` |
| `worstRating` | `number` | No | – | Lowest value of the scale; below `bestRating`. Only with `ratingValue` |
| `reviews` | `Review[]` | No | – | Individual reviews (at least one), shaped as in [`ProductSchema`](../product/#reviews); output as `review`. |
| `isPartOf` | `{ type?, id?, name?, headline?, url? }` or an array | No | – | Reference by `id` or `url`; `type` is free text, default `'CreativeWork'` |
| `hasPart` | `{ type?, id?, name?, headline?, url?, position? }[]` | No | – | Reference by `id` or `url`; `type` is free text, default `'CreativeWork'` |
| `about` | `{ type?, id?, name?, headline?, url? }` or an array | No | – | Topic of the application (`type` falls back to `Thing`); needs `id` or `url` |
| `author` | `{ type?, id?, name?, headline?, url? }` or an array | No | – | Author described elsewhere (`type` falls back to `Person`); needs `id` or `url` |
| `creator` | `{ type?, id?, name?, headline?, url? }` or an array | No | – | Creator of the application (`type` falls back to `Person`); needs `id` or `url` |
| `publisher` | `{ type?, id?, name?, headline?, url? }` | No | – | Publisher described elsewhere (`type` falls back to `Organization`); needs `id` or `url` |
| `meta` | `boolean` | No | `true` | `false` keeps this schema out of `generateMeta`: it never drives title, description or image. The JSON-LD is unchanged. See [Meta tags](../../guides/meta-tags/). |
| `changefreq` | `'always' \| 'hourly' \| 'daily' \| 'weekly' \| 'monthly' \| 'yearly' \| 'never'` | No | – | Sitemap hint, see [Sitemap hints](../../guides/meta-tags/#sitemap-hints). |
| `priority` | `number` (0–1) | No | – | Sitemap hint. |

## Rich result

Google shows a software app rich result only with a price and a rating: set `price` +
`priceCurrency` (`0` for a free app) and `ratingValue` with `reviewCount` or `ratingCount`, or
`reviews`. Without them the markup stays valid, the page just gets no rich result, and the build
log says which part is missing. The component does not require them, because a new app has no
ratings yet.

## Rules

- `price` and `priceCurrency` only together: `price` without a currency fails with
  `Required when "price" is set` at `priceCurrency`, and the other way round. The same applies
  to `ratingValue` and `reviewCount`.
- `price` is a non-negative number or a numeric string such as `"19.99"`; `priceCurrency` is a
  three-letter ISO 4217 code in upper case.
- `ratingValue` comes with `reviewCount` or `ratingCount` (or neither). A numeric `ratingValue` is not above
  `bestRating` (5 when not set) and not below `worstRating` (0 when not set, so a rating of 0 stays valid);
  `worstRating` is below `bestRating`. A percentage or fraction (`"60%"`, `"6/10"`) carries its own scale and
  excludes `bestRating` and `worstRating`.
  `reviewCount` and `ratingCount` are positive integers.
- `url` must be an absolute `http(s)` URL.
- Recommended fields: `description`, `url`, `operatingSystem`, `applicationCategory`,
  `offers` (from `price` and `priceCurrency`), `aggregateRating` (from `ratingValue` and
  `reviewCount`). Each missing one produces a warning after the build (see
  [Validation](../../guides/validation/)).

## Meta tags

With `generateMeta: true` a SoftwareApplication, WebApplication or MobileApplication can be the primary schema: `name` becomes
`og:title` and `twitter:title`, `description` the description tags. The component has no image
prop, so the generated tags contain no image and `twitter:card` is `summary`. See
[Meta tags and sitemap hints](../../guides/meta-tags/).
