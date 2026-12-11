---
title: Integration options
description: Everything structuredData() accepts. Options are validated when the integration is created.
order: 1
---

```js
structuredData({ /* options */ })
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `siteUrl` | `string` | – | Absolute http(s) base URL. Falls back to Astro's `site`; one of the two is required |
| `useGraph` | `boolean` | `false` | Combine all schemas of a page into one `@graph` block; needs `<SchemaGraph />` in the layout |
| `generateMeta` | `boolean` | `false` | Generate head meta tags (canonical, `og:*`, `twitter:*` …) from the schemas |
| `siteName` | `string` | – | Site name for `og:site_name` |
| `locale` | `string` | – | Locale for `og:locale`, e.g. `de_DE` |
| `twitterSite` | `string` | – | Handle for `twitter:site`, e.g. `@my_site` |
| `twitterCreator` | `string` | – | Fallback handle for `twitter:creator` |
| `timeZone` | `string` (IANA, e.g. `'Europe/Berlin'`) | `'UTC'` | Time zone for completing date-time fields given as a date only or without offset, see [Dates and time zones](../../guides/validation/#dates-and-time-zones). Not setting it while dates are completed logs a warning; required from 3.0 |
| `warnOnMissingRecommended` | `boolean` | `true` | Log build warnings when recommended properties (rules from web-checks) are absent |
| `siteProfile` | `'company' \| 'local_business' \| 'blog' \| 'shop' \| 'software' \| 'agency' \| 'docs' \| 'event' \| 'association' \| 'person' \| 'none' \| { type, ignore?: string[] }` | – | Kind of website; the build hints at usual types no page carries, see [Site profile](../../guides/validation/#site-profile). Hints only, `ignore` lists types that are missing on purpose |
| `defaultLocalBusiness` | `LocalBusinessSchema` props | – | Site-wide defaults merged into `LocalBusinessSchema` |
| `defaultArticlePublisher` | `{ name: string; logo?: { url: string }; id?: string }` | – | Default publisher for `ArticleSchema`, `WebPageSchema`, `OrganizationSchema` and the hiring organisation of `JobPostingSchema`; `id` is emitted as `@id` wherever this default is used |
| `defaultBrand` | `Brand \| string` | – | Default brand for `ProductSchema` |
| `defaultShippingDetails` | `OfferShippingDetails` | – | Default shipping details for `ProductSchema` |
| `defaultReturnPolicy` | `MerchantReturnPolicy` | – | Default return policy for `ProductSchema` |

Unknown keys and invalid values (a `locale` that is not like `de_DE`, a handle without `@`, a
relative `siteUrl`) fail the build. `defaultBrand`, `defaultShippingDetails` and
`defaultReturnPolicy` are checked like the matching `ProductSchema` props (see
[Validation](../../guides/validation/)).
