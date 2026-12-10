---
title: ServiceSchema
description: Outputs a Service with provider, area served, audience and offers, for the page of one service.
order: 16
---

`ServiceSchema` produces a [`Service`](https://schema.org/Service): one service a business or
person offers, with the provider, the area it is offered in, its audience and its price. Use it
on the page that presents the service. Google shows no rich result for `Service`; the node
makes the service a part of the page's graph: the provider links to the organization, the page
links to the service.

## Example

```astro
---
// src/pages/web-development.astro
import Layout from '../layouts/Layout.astro';
import { ServiceSchema } from '@casoon/astro-structured-data/components';
---
<Layout title="Web development">
  <ServiceSchema
    id="https://example.com/web-development/#service"
    name="Web development"
    description="Fast websites for companies."
    url="https://example.com/web-development/"
    serviceType="Web development"
    provider={{ id: 'https://example.com/#organization' }}
    mainEntityOfPage={{ id: 'https://example.com/web-development/' }}
    areaServed={[
      { type: 'City', name: 'Rostock' },
      { type: 'State', name: 'Mecklenburg-Vorpommern' },
    ]}
    audience={{ audienceType: 'Craftsmen' }}
    offers={{
      priceSpecification: {
        minPrice: 1500,
        maxPrice: 4000,
        priceCurrency: 'EUR',
        valueAddedTaxIncluded: false,
      },
    }}
  />
</Layout>
```

## Output

```json
{
  "@context": "https://schema.org",
  "@type": "Service",
  "@id": "https://example.com/web-development/#service",
  "name": "Web development",
  "description": "Fast websites for companies.",
  "serviceType": "Web development",
  "url": "https://example.com/web-development/",
  "mainEntityOfPage": { "@type": "WebPage", "@id": "https://example.com/web-development/" },
  "provider": { "@type": "Organization", "@id": "https://example.com/#organization" },
  "areaServed": [
    { "@type": "City", "name": "Rostock" },
    { "@type": "State", "name": "Mecklenburg-Vorpommern" }
  ],
  "audience": { "@type": "Audience", "audienceType": "Craftsmen" },
  "offers": {
    "@type": "Offer",
    "priceSpecification": {
      "@type": "PriceSpecification",
      "minPrice": 1500,
      "maxPrice": 4000,
      "priceCurrency": "EUR",
      "valueAddedTaxIncluded": false
    }
  }
}
```

A fixed price is `price` and `priceCurrency` on the offer, or `price` and `priceCurrency` in
its `priceSpecification`; a starting price or a range is `minPrice` (and `maxPrice`) in the
`priceSpecification`. An offer needs no price at all. Other schema.org properties of an offer
(`url`, `availability`, ...) are passed through.

## Props

| Prop | Type | Required | Default/fallback | Description |
| --- | --- | --- | --- | --- |
| `id` | `string` | No | – | Output as the service's `@id`, so other nodes can reference it. |
| `name` | `string` | Yes | – | Name of the service. |
| `description` | `string` | No | – | Short description. |
| `url` | `string` (absolute http(s) URL) | No | – | Page of the service. |
| `serviceType` | `string` | No | – | Kind of service, e.g. `'Web development'`. |
| `provider` | `{ type?, id?, name?, headline?, url? }` | No | – | Who offers the service (`type` falls back to `Organization`); needs `id` or `url`. |
| `areaServed` | `string`, `{ type?, name, id?, url? }` or an array of both | No | – | Where the service is offered: a place name as text, or a place with `type` `'Place'` (default), `'AdministrativeArea'`, `'City'`, `'State'` or `'Country'`. |
| `audience` | `{ audienceType }` or an array | No | – | Who the service is for, output as `Audience`. |
| `offers` | offer object or an array | No | – | `Offer` with optional `price` and `priceCurrency` (set together), `priceSpecification` (`price` or `minPrice` with optional `maxPrice`, `priceCurrency`, `valueAddedTaxIncluded`), `url`, `availability` and more. |
| `mainEntityOfPage` | `{ type?, id?, name?, headline?, url? }` | No | – | The page that presents the service (`type` falls back to `WebPage`); needs `id` or `url`. |
| `meta` | `boolean` | No | `true` | `false` keeps this schema out of `generateMeta`: it never drives title, description or image. The JSON-LD is unchanged. See [Meta tags](../../guides/meta-tags/). |
| `changefreq` | `'always' \| 'hourly' \| 'daily' \| 'weekly' \| 'monthly' \| 'yearly' \| 'never'` | No | – | Sitemap hint, see [Sitemap hints](../../guides/meta-tags/#sitemap-hints). |
| `priority` | `number` (0–1) | No | – | Sitemap hint. |

## Rules

Violations fail the build (see [Validation](../../guides/validation/)):

- `name` is required and must not be empty.
- `provider` and `mainEntityOfPage` need `id` or `url`.
- In an offer, `price` and `priceCurrency` are set together; `priceCurrency` is a three-letter
  ISO 4217 code in upper case.
- A `priceSpecification` needs `price` or `minPrice` (not both). `maxPrice` is only allowed with
  `minPrice` and must not be lower than it.
- `areaServed` types are limited to `Place`, `AdministrativeArea`, `City`, `State` and `Country`.

## Meta tags

A `Service` never drives the page's title, description or image, even with `generateMeta`;
use a [`WebPageSchema`](../webpage/) for the page itself.
