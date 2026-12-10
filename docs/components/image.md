---
title: ImageSchema
description: Outputs an ImageObject with license metadata (creator, credit, copyright notice, license) for an image page.
order: 22
---

`ImageSchema` produces an [`ImageObject`](https://schema.org/ImageObject) with the license
metadata Google reads for [image
metadata](https://developers.google.com/search/docs/appearance/structured-data/image-license-metadata):
Google Images can show a "Licensable" badge and the creator, credit and copyright notice next to
the image. Use it on a page that presents one image, such as a photo page of a gallery or stock
site. For the lead image of an article or page, pass the same fields inside the image object of
[`ArticleSchema`](../article/#image-metadata), [`WebPageSchema`](../webpage/#image-metadata) or
[`CollectionPageSchema`](../collection-page/) instead.

## Example

```astro
---
// src/pages/photos/harbour.astro
import { ImageSchema } from '@casoon/astro-structured-data/components';
---
<ImageSchema
  contentUrl="https://example.com/photos/harbour.jpg"
  creator={{ type: 'Person', name: 'Ada Lovelace', url: 'https://example.com/photographers/ada/' }}
  creditText="Ada Lovelace / Example Photos"
  copyrightNotice="© 2026 Ada Lovelace"
  license="https://example.com/license/"
  acquireLicensePage="https://example.com/photos/harbour/buy/"
/>
```

## Output

```json
{
  "@context": "https://schema.org",
  "@type": "ImageObject",
  "url": "https://example.com/photos/harbour.jpg",
  "contentUrl": "https://example.com/photos/harbour.jpg",
  "license": "https://example.com/license/",
  "acquireLicensePage": "https://example.com/photos/harbour/buy/",
  "creditText": "Ada Lovelace / Example Photos",
  "creator": {
    "@type": "Person",
    "name": "Ada Lovelace",
    "url": "https://example.com/photographers/ada/"
  },
  "copyrightNotice": "© 2026 Ada Lovelace"
}
```

## Props

| Prop | Type | Required | Default/fallback | Description |
| --- | --- | --- | --- | --- |
| `contentUrl` | `string` (URL or `/path`) | Yes | – | The image file; also output as `url` |
| `id` | `string` | No | – | Output as the image's `@id`, so other nodes can reference it |
| `name` | `string` | No | – | Name of the image |
| `description` | `string` | No | – | Description of the image |
| `width` | `number` (positive integer) | No | – | Width in pixels |
| `height` | `number` (positive integer) | No | – | Height in pixels |
| `format` | `string` (MIME type) | No | – | Output as `encodingFormat`, e.g. `'image/jpeg'` |
| `caption` | `string` | No | – | Caption |
| `license` | `string` (absolute URL) | One of `license`, `creator`, `creditText`, `copyrightNotice` | – | Page with the license terms |
| `acquireLicensePage` | `string` (absolute URL) | No | – | Page that tells how to obtain a license; Google uses it for the "Licensable" badge |
| `creditText` | `string` | One of the four | – | Credit line to show with the image |
| `creator` | `{ type?, name, id?, url? }` or an array | One of the four | `type`: `'Person'` | Creator of the image; `type` is `'Person'` or `'Organization'` |
| `copyrightNotice` | `string` | One of the four | – | Copyright notice |
| `meta` | `boolean` | No | `true` | `false` keeps this schema out of `generateMeta`. See [Meta tags](../../guides/meta-tags/). |
| `changefreq`, `priority` | sitemap hints | No | – | See [Meta tags and sitemap hints](../../guides/meta-tags/) |

## Rules

Violations fail the build (see [Validation](../../guides/validation/)):

- `contentUrl` is required.
- At least one of `creator`, `creditText`, `copyrightNotice` or `license` is required, as in
  Google's guidelines.
- `license` and `acquireLicensePage` must be absolute `http(s)` URLs.

The component has no recommended fields.

## Image metadata in other components

`imageUrl` of `ArticleSchema`, `image` of `WebPageSchema` and `primaryImageOfPage` of
`CollectionPageSchema` take either a URL or an object with the same fields:
`{ url, width?, height?, format?, caption?, license?, acquireLicensePage?, creditText?, creator?, copyrightNotice? }`.
With license metadata the output also carries `contentUrl` (the same URL), which Google requires.
`acquireLicensePage` alone is not enough: the object also needs one of `creator`, `creditText`,
`copyrightNotice` or `license`.
