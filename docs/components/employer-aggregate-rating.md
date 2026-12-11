---
title: EmployerAggregateRatingSchema
description: Outputs an EmployerAggregateRating, the average rating users gave an employer, for pages that host employer ratings.
order: 26
---

`EmployerAggregateRatingSchema` produces an
[`EmployerAggregateRating`](https://schema.org/EmployerAggregateRating): the average of the
ratings that users gave a hiring organization. It follows Google's [employer aggregate
rating](https://developers.google.com/search/docs/appearance/structured-data/employer-rating)
markup. Use it on the page of a company on a job or employer review site, where users post their
own ratings.

It is a component of its own, not an option of `OrganizationSchema`: the rating belongs to the
organization being rated, which is usually another company than the site's owner, and the
output is a node with its own type (`itemReviewed` points to the organization). An
organization's own `ratingValue` and `reviews` on `OrganizationSchema` are ordinary review
snippets and subject to Google's rules on self-serving reviews.

## Example

```astro
---
// src/pages/employers/acme.astro
import Layout from '../../layouts/Layout.astro';
import { EmployerAggregateRatingSchema } from '@casoon/astro-structured-data/components';
---
<Layout title="Acme as an employer">
  <EmployerAggregateRatingSchema
    itemReviewed={{ name: 'Acme Corp', url: 'https://acme.example/' }}
    ratingValue={4.2}
    ratingCount={120}
    reviewCount={80}
    bestRating={5}
    worstRating={1}
  />
</Layout>
```

## Output

```json
{
  "@context": "https://schema.org",
  "@type": "EmployerAggregateRating",
  "itemReviewed": { "@type": "Organization", "name": "Acme Corp", "url": "https://acme.example/" },
  "ratingValue": 4.2,
  "ratingCount": 120,
  "reviewCount": 80,
  "bestRating": 5,
  "worstRating": 1
}
```

## Props

| Prop | Type | Required | Default/fallback | Description |
| --- | --- | --- | --- | --- |
| `id` | `string` | No | – | Output as the rating's `@id` |
| `itemReviewed` | `{ name, type?, id?, url? }` | Yes | – | The organization being rated; `type` is free text, default `'Organization'` |
| `ratingValue` | `number` | Yes | – | Average rating on the scale from `worstRating` to `bestRating` |
| `ratingCount` | `number` (positive integer) | One of `ratingCount`, `reviewCount` | – | Number of ratings |
| `reviewCount` | `number` (positive integer) | One of `ratingCount`, `reviewCount` | – | Number of reviews |
| `bestRating` | `number` (positive) | No (recommended) | 5 | Highest value of the scale |
| `worstRating` | `number` | No (recommended) | 1 | Lowest value of the scale |
| `meta` | `boolean` | No | `true` | `false` keeps this schema out of `generateMeta`: it never drives title, description or image. The JSON-LD is unchanged. See [Meta tags](../../guides/meta-tags/). |
| `changefreq`, `priority` | sitemap hints | No | – | See [Meta tags and sitemap hints](../../guides/meta-tags/) |

## Rules

Violations fail the build (see [Validation](../../guides/validation/)):

- `itemReviewed` needs a `name`; `ratingValue` is required.
- `ratingCount` or `reviewCount` is required.
- `ratingValue` is not above `bestRating` (5 when not set) and not below `worstRating`;
  `worstRating` is below `bestRating`.

Google's guidelines: users post their own ratings on your site; the rating count reflects actual
ratings and the average is calculated from them; the ratings are visible on the page; rate one
specific hiring organization, not a category or a list of companies. Violations can lead to a
manual action.
