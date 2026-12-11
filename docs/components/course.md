---
title: CourseSchema
description: Outputs a Course with provider, for a course page or as an entry in a Google course list.
order: 25
---

`CourseSchema` produces a [`Course`](https://schema.org/Course) with its description and
provider. Google reads it for the [course
list](https://developers.google.com/search/docs/appearance/structured-data/course): an
`ItemList` of `Course` items on a summary page, shown as a carousel of courses. Google retired
the older "Course info" display (with fields such as price and schedule); the component outputs
none of its fields.

## Example

A course page:

```astro
---
// src/pages/courses/rust.astro
import Layout from '../../layouts/Layout.astro';
import { CourseSchema } from '@casoon/astro-structured-data/components';
---
<Layout title="Introduction to Rust">
  <CourseSchema
    name="Introduction to Rust"
    description="Ownership, traits and your first crate."
    url="/courses/rust/"
    provider={{ type: 'Organization', name: 'Example Academy', url: 'https://example.com/' }}
  />
</Layout>
```

```json
{
  "@context": "https://schema.org",
  "@type": "Course",
  "name": "Introduction to Rust",
  "description": "Ownership, traits and your first crate.",
  "url": "https://example.com/courses/rust/",
  "provider": { "@type": "Organization", "name": "Example Academy", "url": "https://example.com/" }
}
```

## Course list

Google wants the list on a summary page with at least three courses, as an `ItemList`: every
`ListItem` has a `position` and an `item` that carries the course with its own `url`, `name`,
`description` and `provider`. Pass the courses as embedded `item`s of
[`ItemListSchema`](../item-list/); all items need the same `@type`.

```astro
<ItemListSchema
  items={courses.map((course) => ({
    item: {
      '@type': 'Course',
      url: `/courses/${course.slug}/`,
      name: course.title,
      description: course.summary,
      provider: { '@type': 'Organization', name: 'Example Academy', sameAs: 'https://example.com' },
    },
  }))}
/>
```

```json
{
  "@context": "https://schema.org",
  "@type": "ItemList",
  "numberOfItems": 3,
  "itemListElement": [
    {
      "@type": "ListItem",
      "position": 1,
      "item": {
        "@type": "Course",
        "url": "https://example.com/courses/rust/",
        "name": "Introduction to Rust",
        "description": "Ownership, traits and your first crate.",
        "provider": { "@type": "Organization", "name": "Example Academy", "sameAs": "https://example.com" }
      }
    }
  ]
}
```

The course pages themselves carry a `CourseSchema`. Google shows about 60 characters of the
`description`.

## Props

| Prop | Type | Required | Default/fallback | Description |
| --- | --- | --- | --- | --- |
| `id` | `string` | No | – | Output as the course's `@id` |
| `name` | `string` | Yes | – | Title of the course |
| `description` | `string` | Yes | – | Description of the course (Google displays about 60 characters) |
| `url` | `string` (URL or `/path`) | No | – | Page of the course |
| `provider` | `{ type?, id?, name?, headline?, url? }` | No (recommended) | – | Organization that publishes the course (`type` falls back to `Organization`); needs `id` or `url` |
| `inLanguage` | `string` | No | – | Language, e.g. `'en'` |
| `ratingValue` | `number` (0 up to `bestRating`) or `string` | No | – | Average rating: a number, a percentage (`"60%"`) or a fraction (`"6/10"`, `"6 / 10"`). Needs `reviewCount` or `ratingCount`; output as `aggregateRating` |
| `reviewCount` | `number` (positive integer) | No | – | Number of reviews; `reviewCount` or `ratingCount` is required with `ratingValue` |
| `ratingCount` | `number` (positive integer) | No | – | Number of ratings, alternative or addition to `reviewCount` |
| `bestRating` | `number` (positive) | No | – | Highest value of the scale of a numeric `ratingValue`; 5 applies when not set. Only with `ratingValue` |
| `worstRating` | `number` | No | – | Lowest value of the scale; below `bestRating`. Only with `ratingValue` |
| `reviews` | `Review[]` | No | – | Individual reviews (at least one), shaped as in [`ProductSchema`](../product/#reviews); output as `review` |
| `meta` | `boolean` | No | `true` | `false` keeps this schema out of `generateMeta`: it never drives title, description or image. The JSON-LD is unchanged. See [Meta tags](../../guides/meta-tags/). |
| `changefreq`, `priority` | sitemap hints | No | – | See [Meta tags and sitemap hints](../../guides/meta-tags/) |

## Rules

Violations fail the build (see [Validation](../../guides/validation/)):

- `name` and `description` are required and must not be empty.
- `provider` needs `id` or `url`.
- `ratingValue` comes with `reviewCount` or `ratingCount` (or neither). A numeric `ratingValue` is not above
  `bestRating` (5 when not set) and not below `worstRating` (0 when not set, so a rating of 0 stays valid);
  `worstRating` is below `bestRating`. A percentage or fraction (`"60%"`, `"6/10"`) carries its own scale and
  excludes `bestRating` and `worstRating`.
  Each review needs `authorName` (under 100 characters), `reviewBody` and `ratingValue` on the same scale rules.
- The recommended field `provider` is reported after the build when missing, unless
  `warnOnMissingRecommended` is off.

A `Course` never drives the page's meta tags.
