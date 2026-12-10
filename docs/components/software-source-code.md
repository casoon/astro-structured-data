---
title: SoftwareSourceCodeSchema
description: Outputs a SoftwareSourceCode node for an open source project, with repository, language, license and author.
order: 20
---

`SoftwareSourceCodeSchema` produces a
[`SoftwareSourceCode`](https://schema.org/SoftwareSourceCode): a program or library as source
code, such as an open source project. It is a node of its own that the project page, a list
of projects ([`ItemListSchema`](../item-list/)) and articles about the project can refer to.
Google shows no rich result for it. For the installed application as a product use
[`SoftwareAppSchema`](../software-app/).

## Example

```astro
---
// src/pages/open-source/astro-structured-data.astro
import Layout from '../../layouts/Layout.astro';
import { SoftwareSourceCodeSchema } from '@casoon/astro-structured-data/components';
---
<Layout title="astro-structured-data">
  <SoftwareSourceCodeSchema
    id="https://example.com/open-source/astro-structured-data/#project"
    name="astro-structured-data"
    description="JSON-LD components for Astro."
    url="https://example.com/open-source/astro-structured-data/"
    codeRepository="https://github.com/casoon/astro-structured-data"
    programmingLanguage="TypeScript"
    license="https://opensource.org/license/mit"
    author={{ id: 'https://example.com/#person' }}
    subjectOf={{ type: 'BlogPosting', id: 'https://example.com/blog/structured-data/#article' }}
  />
</Layout>
```

## Output

```json
{
  "@context": "https://schema.org",
  "@type": "SoftwareSourceCode",
  "@id": "https://example.com/open-source/astro-structured-data/#project",
  "name": "astro-structured-data",
  "description": "JSON-LD components for Astro.",
  "url": "https://example.com/open-source/astro-structured-data/",
  "codeRepository": "https://github.com/casoon/astro-structured-data",
  "programmingLanguage": "TypeScript",
  "license": "https://opensource.org/license/mit",
  "author": { "@type": "Person", "@id": "https://example.com/#person" },
  "subjectOf": { "@type": "BlogPosting", "@id": "https://example.com/blog/structured-data/#article" }
}
```

## Props

| Prop | Type | Required | Default/fallback | Description |
| --- | --- | --- | --- | --- |
| `id` | `string` | No | – | Output as the project's `@id`, so other nodes can reference it |
| `name` | `string` | Yes | – | Name of the project |
| `description` | `string` | No | – | Short description |
| `url` | `string` (URL or `/path`) | No | – | Page of the project |
| `codeRepository` | `string` (absolute http(s) URL) | No | – | Repository of the code |
| `programmingLanguage` | `string` or `string[]` | No | – | Language or languages |
| `license` | `string` | No | – | License, as text or as URL |
| `author` | `{ type?, id?, name?, headline?, url? }` or an array | No | – | Author described elsewhere (`type` falls back to `Person`); needs `id` or `url` |
| `subjectOf` | `{ type?, id?, name?, headline?, url? }` or an array | No | – | Work about the project, e.g. an article (`type` falls back to `CreativeWork`); needs `id` or `url` |
| `meta` | `boolean` | No | `true` | `false` keeps this schema out of `generateMeta`: it never drives title, description or image. The JSON-LD is unchanged. See [Meta tags](../../guides/meta-tags/). |
| `changefreq`, `priority` | sitemap hints | No | – | See [Meta tags and sitemap hints](../../guides/meta-tags/) |

## Rules

Violations fail the build (see [Validation](../../guides/validation/)):

- `name` must not be empty.
- `codeRepository` must be an absolute `http(s)` URL.
- A reference needs `id` or `url`.

The component has no recommended fields.
