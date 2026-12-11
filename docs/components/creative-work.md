---
title: CreativeWorkSchema
description: Outputs a CreativeWork or CreativeWorkSeries as a node of its own, for reference pages and article series.
order: 21
---

`CreativeWorkSchema` produces a [`CreativeWork`](https://schema.org/CreativeWork) or, with
`type="CreativeWorkSeries"`, a [`CreativeWorkSeries`](https://schema.org/CreativeWorkSeries).
Use the first for a work described on its page, such as a customer project, and the second
for a series of articles. Google shows no rich result for either; the node ties the pages
together in the graph.

## Example

A series that lists its parts, and an article that belongs to it:

```astro
---
// src/pages/series/astro.astro
import { CreativeWorkSchema } from '@casoon/astro-structured-data/components';
---
<CreativeWorkSchema
  type="CreativeWorkSeries"
  id="https://example.com/series/astro/#series"
  name="Astro in practice"
  url="https://example.com/series/astro/"
  inLanguage="en"
  hasPart={[
    { type: 'BlogPosting', id: 'https://example.com/blog/part-1/#article', headline: 'Part 1', url: 'https://example.com/blog/part-1/' },
    { type: 'BlogPosting', id: 'https://example.com/blog/part-2/#article' },
  ]}
/>
```

```astro
---
// src/pages/blog/part-1.astro
import { ArticleSchema } from '@casoon/astro-structured-data/components';
---
<ArticleSchema
  id="https://example.com/blog/part-1/#article"
  title="Part 1"
  description="…"
  datePublished="2026-01-01"
  authorName="Ada"
  isPartOf={{ type: 'CreativeWorkSeries', id: 'https://example.com/series/astro/#series' }}
/>
```

## Output

```json
{
  "@context": "https://schema.org",
  "@type": "CreativeWorkSeries",
  "@id": "https://example.com/series/astro/#series",
  "name": "Astro in practice",
  "url": "https://example.com/series/astro/",
  "inLanguage": "en",
  "hasPart": [
    { "@type": "BlogPosting", "@id": "https://example.com/blog/part-1/#article", "headline": "Part 1", "url": "https://example.com/blog/part-1/" },
    { "@type": "BlogPosting", "@id": "https://example.com/blog/part-2/#article" }
  ]
}
```

The article carries `"isPartOf": { "@type": "CreativeWorkSeries", "@id": "…/series/astro/#series" }`.
The series and its parts refer to each other by the same `@id`s.

A reference page for a customer project, with the application as its own node:

```astro
<CreativeWorkSchema
  id="https://example.com/work/picture-platform/#reference"
  name="Picture platform"
  description="A platform for school photos."
  url="https://example.com/work/picture-platform/"
  about={{ type: 'SoftwareApplication', id: 'https://example.com/work/picture-platform/#app' }}
  creator={{ id: 'https://example.com/#person' }}
  mainEntityOfPage={{ id: 'https://example.com/work/picture-platform/' }}
/>
```

## Props

| Prop | Type | Required | Default/fallback | Description |
| --- | --- | --- | --- | --- |
| `type` | `'CreativeWork' \| 'CreativeWorkSeries'` | No | `'CreativeWork'` | The `@type` of the node |
| `id` | `string` | No | – | Output as the work's `@id`, so other nodes can reference it |
| `name` | `string` | Yes | – | Name of the work or series |
| `description` | `string` | No | – | Short description |
| `url` | `string` (URL or `/path`) | No | – | Page of the work |
| `inLanguage` | `string` | No | – | Language, e.g. `'de-DE'` |
| `about` | `{ type?, id?, name?, headline?, url? }` or an array | No | – | Topic (`type` falls back to `Thing`); needs `id` or `url` |
| `creator` | `{ type?, id?, name?, headline?, url? }` or an array | No | – | Creator described elsewhere (`type` falls back to `Person`); needs `id` or `url` |
| `mainEntityOfPage` | `{ type?, id?, name?, headline?, url? }` | No | – | Page that shows the work (`type` falls back to `WebPage`); needs `id` or `url` |
| `hasPart` | `{ type?, id?, name?, headline?, url?, position? }[]` | No | – | Parts such as the articles of a series, by `id` or `url`; `type` is free text, default `'CreativeWork'` |
| `ratingValue` | `number` (0–5) | No | – | Average rating, output with `reviewCount` as `aggregateRating` (review snippets for a `CreativeWorkSeries`) |
| `reviewCount` | `number` (positive integer) | No | – | Number of ratings; required together with `ratingValue` |
| `reviews` | `Review[]` | No | – | Individual reviews (at least one), shaped as in [`ProductSchema`](../product/#reviews); output as `review` |
| `meta` | `boolean` | No | `true` | `false` keeps this schema out of `generateMeta`: it never drives title, description or image. The JSON-LD is unchanged. See [Meta tags](../../guides/meta-tags/). |
| `changefreq`, `priority` | sitemap hints | No | – | See [Meta tags and sitemap hints](../../guides/meta-tags/) |

## Rules

Violations fail the build (see [Validation](../../guides/validation/)):

- `name` must not be empty; `type` is one of the two values.
- Each reference needs `id` or `url`; `hasPart` needs at least one entry.
- `ratingValue` and `reviewCount` are set together or not at all. Each review needs `authorName`,
  `reviewBody` and `ratingValue` (not above `bestRating`, default 5).

The component has no recommended fields.
