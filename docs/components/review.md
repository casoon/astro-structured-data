---
title: ReviewSchema
description: Outputs a single Review of an item, for review snippets outside Product pages; plus the shared reviews prop.
order: 27
---

`ReviewSchema` produces a [`Review`](https://schema.org/Review) of one item as a node of its
own. It follows Google's [review
snippet](https://developers.google.com/search/docs/appearance/structured-data/review-snippet)
markup: a review of a book, course, event, local business, movie, organization, product, recipe,
software application and the other supported types.

When the page describes the reviewed item itself, put the reviews into that item instead: the
`reviews` prop of `ProductSchema`, `LocalBusinessSchema`, `OrganizationSchema`, `EventSchema`,
`RecipeSchema`, `SoftwareAppSchema`, `CourseSchema` and `CreativeWorkSchema` outputs them as
`review`, next to the `aggregateRating` from `ratingValue` and `reviewCount`. Use
`ReviewSchema` for a page that is one review of something described elsewhere, such as a review
article.

## Example

```astro
---
// src/pages/reviews/gadget.astro
import Layout from '../../layouts/Layout.astro';
import { ReviewSchema } from '@casoon/astro-structured-data/components';
---
<Layout title="Gadget review">
  <ReviewSchema
    itemReviewed={{ type: 'Product', name: 'Super Gadget', url: '/gadget/' }}
    authorName="Alex"
    datePublished="2026-08-01T10:00:00+02:00"
    reviewBody="Works as advertised."
    ratingValue={4}
  />
</Layout>
```

## Output

```json
{
  "@context": "https://schema.org",
  "@type": "Review",
  "itemReviewed": { "@type": "Product", "name": "Super Gadget", "url": "https://example.com/gadget/" },
  "author": { "@type": "Person", "name": "Alex" },
  "datePublished": "2026-08-01T10:00:00+02:00",
  "reviewBody": "Works as advertised.",
  "reviewRating": { "@type": "Rating", "ratingValue": 4, "bestRating": 5 }
}
```

## Props

| Prop | Type | Required | Default/fallback | Description |
| --- | --- | --- | --- | --- |
| `id` | `string` | No | – | Output as the review's `@id` |
| `itemReviewed` | `{ type, name, id?, url? }` | Yes | – | The reviewed item. `type` is one of `Book`, `Course`, `CreativeWorkSeason`, `CreativeWorkSeries`, `Episode`, `Event`, `Game`, `HowTo`, `LocalBusiness`, `MediaObject`, `Movie`, `MusicPlaylist`, `MusicRecording`, `Organization`, `Product`, `Recipe`, `SoftwareApplication` |
| `authorName` | `string` | Yes | – | Name of the reviewer; must be shorter than 100 characters (Google: otherwise the review is not eligible for review snippets) |
| `authorType` | `'Person' \| 'Organization'` | No | `'Person'` | Type of the author |
| `datePublished` | `string \| Date` | No (recommended) | – | ISO 8601 |
| `reviewBody` | `string` | Yes | – | Text of the review |
| `ratingValue` | `number` or `string` | Yes | – | The rating, from `worstRating` to `bestRating`, or a percentage (`"60%"`) or fraction (`"6/10"`) |
| `bestRating` | `number` (positive) | No (recommended) | 5 | Output as `5` when not set |
| `worstRating` | `number` | No (recommended) | – | Output when set |
| `meta` | `boolean` | No | `true` | `false` keeps this schema out of `generateMeta`: it never drives title, description or image. The JSON-LD is unchanged. See [Meta tags](../../guides/meta-tags/). |
| `changefreq`, `priority` | sitemap hints | No | – | See [Meta tags and sitemap hints](../../guides/meta-tags/) |

The `reviews` entries of the other components take the same fields except `itemReviewed`.

## Rules

Violations fail the build (see [Validation](../../guides/validation/)):

- `itemReviewed` has a supported `type` and a `name`.
- `ratingValue` is not above `bestRating` (5 when not set) and not below `worstRating`;
  `worstRating` is below `bestRating`.
- A percentage or fraction `ratingValue` carries its own scale: it excludes `bestRating` and `worstRating`
  and is output without the default `bestRating`.
- `authorName` is shorter than 100 characters; longer names are an error, because Google does not use
  such a review for review snippets.

## Self-serving reviews

Google does not show review stars for `LocalBusiness` or `Organization` pages when the reviewed
business controls the reviews about itself, including reviews embedded through third-party
widgets such as Google Business or Facebook reviews. Ratings must come directly from users, and
editors must not create or curate them. The rules apply equally to sites that collect reviews
about other businesses.
