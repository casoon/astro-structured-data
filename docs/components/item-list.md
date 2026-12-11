---
title: ItemListSchema
description: Outputs an ItemList of links, embedded nodes or references, for hub pages, project lists and carousels.
order: 19
---

`ItemListSchema` produces an [`ItemList`](https://schema.org/ItemList): an ordered list of
entries, each a [`ListItem`](https://schema.org/ListItem). Use it for a list that is a node of
its own: a hub page, a list of projects or references, or a carousel of pages on your site.
For the list of a collection page use `mainEntity` of
[`CollectionPageSchema`](../collection-page/), which takes the same entries. Google can show
lists of pages as a carousel; see [Google:
Carousel](https://developers.google.com/search/docs/appearance/structured-data/carousel).

## Example

A list of embedded nodes:

```astro
---
// src/pages/open-source.astro
import Layout from '../layouts/Layout.astro';
import { ItemListSchema } from '@casoon/astro-structured-data/components';
---
<Layout title="Open source">
  <ItemListSchema
    id="https://example.com/open-source/#list"
    name="Open source projects"
    itemListOrder="Unordered"
    items={[
      { item: { '@type': 'SoftwareSourceCode', name: 'astro-structured-data', url: 'https://example.com/open-source/asd/' } },
      { item: { '@type': 'SoftwareSourceCode', name: 'web-checks', url: 'https://example.com/open-source/web-checks/' } },
    ]}
  />
</Layout>
```

## Output

```json
{
  "@context": "https://schema.org",
  "@type": "ItemList",
  "@id": "https://example.com/open-source/#list",
  "name": "Open source projects",
  "itemListOrder": "https://schema.org/ItemListOrderUnordered",
  "numberOfItems": 2,
  "itemListElement": [
    {
      "@type": "ListItem",
      "position": 1,
      "item": { "@type": "SoftwareSourceCode", "name": "astro-structured-data", "url": "https://example.com/open-source/asd/" }
    },
    {
      "@type": "ListItem",
      "position": 2,
      "item": { "@type": "SoftwareSourceCode", "name": "web-checks", "url": "https://example.com/open-source/web-checks/" }
    }
  ]
}
```

A list of courses for Google's course list is a list of embedded `Course` items; see
[`CourseSchema`](../course/#course-list).

Each entry takes exactly one of three forms:

| Entry | Output | Use |
| --- | --- | --- |
| `{ url, name? }` | `ListItem` with `url` (and `name`) | Summary list: every entry links to a page that has the full markup (carousel) |
| `{ item }` | `ListItem` with the node embedded as `item` | Entries described right here; `item` is any object with an `@type` |
| `{ reference }` | `ListItem` whose `item` is a link by `@id` or `url` | Entries described elsewhere on the page |

`position` and `numberOfItems` follow the order of `items`.

## Props

| Prop | Type | Required | Default/fallback | Description |
| --- | --- | --- | --- | --- |
| `id` | `string` | No | – | Output as the list's `@id`, so other nodes can reference it |
| `name` | `string` | No | – | Name of the list |
| `itemListOrder` | `'Ascending' \| 'Descending' \| 'Unordered'` | No | – | Output as `https://schema.org/ItemListOrder…` |
| `items` | `{ url?, name?, item?, reference? }[]` | Yes | – | The entries, at least one |
| `meta` | `boolean` | No | `true` | `false` keeps this schema out of `generateMeta`: it never drives title, description or image. The JSON-LD is unchanged. See [Meta tags](../../guides/meta-tags/). |
| `changefreq`, `priority` | sitemap hints | No | – | See [Meta tags and sitemap hints](../../guides/meta-tags/) |

A `reference` is `{ type?, id?, name?, headline?, url? }` with `id` or `url`; `type` falls
back to `Thing`. `url` is an absolute `http(s)` URL or a root-relative path.

## Rules

Violations fail the build (see [Validation](../../guides/validation/)):

- `items` needs at least one entry.
- An entry has exactly one of `url`, `item` and `reference`; `name` only goes with `url`.
- A list of URLs consists of URLs only, as Google's carousel requires.
- Embedded `item`s all have the same `@type`, and each has one.

The component has no recommended fields.
