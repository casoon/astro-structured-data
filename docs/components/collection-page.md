---
title: CollectionPageSchema
description: Outputs a CollectionPage with an ItemList of products or any other items; use it on category, listing, series and archive pages.
order: 3
---

`CollectionPageSchema` describes a page that lists things, such as a shop category, a series
or a tag page. It outputs a [`CollectionPage`](https://schema.org/CollectionPage) whose
`mainEntity` is an [`ItemList`](https://schema.org/ItemList). Pass `products` for a list of
`Product` entries, each with its URL and, if known, image and price, or `mainEntity` for a
list of any other items (see [`ItemListSchema`](../item-list/)). Google has no dedicated rich
result for collection pages; the list tells search engines which pages belong to the
collection. The products' own detail pages use [`ProductSchema`](../product/).

## Usage

A category page built from a content collection of products:

```astro
---
// src/pages/shop/[category].astro
import { getCollection } from 'astro:content';
import { CollectionPageSchema } from '@casoon/astro-structured-data/components';

export async function getStaticPaths() {
  const categories = await getCollection('categories');
  return categories.map((category) => ({ params: { category: category.id }, props: { category } }));
}

const { category } = Astro.props;
const products = await getCollection('products', (p) => p.data.category === category.id);
---
<CollectionPageSchema
  name={category.data.title}
  description={category.data.description}
  products={products.map((p) => ({
    name: p.data.name,
    url: `/products/${p.id}/`,
    imageUrl: p.data.image,
    price: p.data.price,
    priceCurrency: p.data.price === undefined ? undefined : 'EUR',
  }))}
/>
```

`price` and `priceCurrency` must be set together, so the currency is only passed for products
with a price. A prop with the value `undefined` counts as not set.

## Output

On `/shop/lamps/`, for three products of which the last has no image and no price:

```json
{
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  "name": "Lamps",
  "description": "Desk, floor and pendant lamps.",
  "url": "https://example.com/shop/lamps/",
  "mainEntity": {
    "@type": "ItemList",
    "numberOfItems": 3,
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "item": {
          "@type": "Product",
          "name": "Arc Floor Lamp",
          "url": "https://example.com/products/arc-floor-lamp/",
          "image": "https://example.com/images/arc.jpg",
          "offers": {
            "@type": "Offer",
            "price": 189,
            "priceCurrency": "EUR"
          }
        }
      },
      {
        "@type": "ListItem",
        "position": 2,
        "item": {
          "@type": "Product",
          "name": "Pixel Desk Lamp",
          "url": "https://example.com/products/pixel-desk-lamp/",
          "image": "https://example.com/images/pixel.jpg",
          "offers": {
            "@type": "Offer",
            "price": "49.90",
            "priceCurrency": "EUR"
          }
        }
      },
      {
        "@type": "ListItem",
        "position": 3,
        "item": {
          "@type": "Product",
          "name": "Globe Pendant",
          "url": "https://example.com/products/globe-pendant/"
        }
      }
    ]
  }
}
```

- `url` is the current page, built from `siteUrl` and the page path.
- `numberOfItems` and the `position` of each entry follow the order of `products`.
- Root-relative product URLs and images are completed with `siteUrl`.
- A product with `price` gets an `Offer` with `price` and `priceCurrency`; no availability is
  added.

A page of articles in a series, listing references to the articles' `@id`s:

```astro
<CollectionPageSchema
  name="Astro series"
  description="All parts of the series."
  author={{ id: 'https://example.com/#ada' }}
  primaryImageOfPage="/series/astro/cover.jpg"
  mainEntity={{
    items: [
      { reference: { type: 'BlogPosting', id: 'https://example.com/blog/part-1/#article' } },
      { reference: { type: 'BlogPosting', id: 'https://example.com/blog/part-2/#article' } },
    ],
  }}
/>
```

`mainEntity` becomes an `ItemList` with `numberOfItems` and numbered `ListItem` entries,
`primaryImageOfPage` an `ImageObject` with the given `url`, and `author` a link to the node
described elsewhere.

## Props

| Prop | Type | Required | Default / fallback | Description |
| --- | --- | --- | --- | --- |
| `id` | `string` | No | – | Output as the page's `@id`, so other nodes can reference it |
| `name` | `string` | Yes | – | Name of the collection, e.g. the category |
| `description` | `string` | Yes | – | Description of the collection |
| `products` | `Product[]` | One of `products` and `mainEntity` | – | Listed products, at least one |
| `mainEntity` | `{ id?, name?, itemListOrder?, items }` | One of `products` and `mainEntity` | – | The list as an `ItemList`; `items` are as in [`ItemListSchema`](../item-list/) |
| `primaryImageOfPage` | `string \| ImageObject` (URL or `/path`) | No | – | Main image of the page, output as an `ImageObject`. An object `{ url, width?, height?, format?, caption?, license?, acquireLicensePage?, creditText?, creator?, copyrightNotice? }` adds license metadata, see [`ImageSchema`](../image/) |
| `isPartOf` | `{ type?, id?, name?, headline?, url? }` or an array | No | – | Reference by `id` or `url`; `type` is free text, default `'CreativeWork'` |
| `hasPart` | `{ type?, id?, name?, headline?, url?, position? }[]` | No | – | Reference by `id` or `url`; `type` is free text, default `'CreativeWork'` |
| `about` | `{ type?, id?, name?, headline?, url? }` or an array | No | – | Topic of the page (`type` falls back to `Thing`); needs `id` or `url` |
| `author` | `{ type?, id?, name?, headline?, url? }` or an array | No | – | Author described elsewhere (`type` falls back to `Person`); needs `id` or `url` |
| `creator` | `{ type?, id?, name?, headline?, url? }` or an array | No | – | Creator of the page (`type` falls back to `Person`); needs `id` or `url` |
| `publisher` | `{ type?, id?, name?, headline?, url? }` | No | – | Publisher described elsewhere (`type` falls back to `Organization`); needs `id` or `url` |
| `meta` | `boolean` | No | `true` | `false` keeps this schema out of `generateMeta`: it never drives title, description or image. The JSON-LD is unchanged. See [Meta tags](../../guides/meta-tags/). |
| `changefreq`, `priority` | sitemap hints | No | – | See [Meta tags and sitemap hints](../../guides/meta-tags/) |

Each entry in `products`:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `name` | `string` | Yes | Product name |
| `url` | `string` (URL or `/path`) | Yes | Product detail page |
| `imageUrl` | `string` (URL or `/path`) | No | Product image, output as `image` |
| `price` | `number \| string` | No | Price; non-negative, a string must be numeric like `'49.90'` |
| `priceCurrency` | `string` (ISO 4217) | No | Currency, e.g. `'EUR'` |

"URL or `/path`" means an absolute `http(s)` URL or a root-relative path. No other properties
are allowed in a product entry.

## Rules

Violations fail the build (see [Validation](../../guides/validation/)):

- Either `products` or `mainEntity` is required ("Needs "products" or "mainEntity""), not both.
- `products` needs at least one entry.
- `mainEntity` follows the rules of [`ItemListSchema`](../item-list/#rules).
- In each entry, `price` and `priceCurrency` are set together or not at all.
- `name` and `description` must not be empty.

The component uses no integration defaults apart from `siteUrl` and has no recommended
fields.
