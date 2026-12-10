---
title: PersonSchema
description: Outputs a Person as a node of its own with a fixed @id, to refer to as author, creator or founder.
order: 17
---

`PersonSchema` produces a [`Person`](https://schema.org/Person) with a fixed `@id`. Output it
once, on every page or on the person's own page, and let other nodes point to the `id`: an
article's `author`, a service's `provider` or an organization's `founder`. For a person's
profile page with Google's profile page markup use [`ProfilePageSchema`](../profile-page/)
instead.

## Example

```astro
---
// src/pages/about.astro
import Layout from '../layouts/Layout.astro';
import { PersonSchema } from '@casoon/astro-structured-data/components';
---
<Layout title="About">
  <PersonSchema
    id="https://example.com/ada/#person"
    name="Ada Lovelace"
    url="https://example.com/ada/"
    jobTitle="Web developer"
    email="ada@example.com"
    description="Builds fast websites."
    worksFor={{ id: 'https://example.com/#organization' }}
    knowsAbout={['Astro', 'SEO']}
    address={{ addressLocality: 'Rostock', addressRegion: 'Mecklenburg-Vorpommern', addressCountry: 'DE' }}
    sameAs={['https://github.com/ada']}
    imageUrl="/ada.jpg"
  />
</Layout>
```

## Output

```json
{
  "@context": "https://schema.org",
  "@type": "Person",
  "@id": "https://example.com/ada/#person",
  "name": "Ada Lovelace",
  "url": "https://example.com/ada/",
  "jobTitle": "Web developer",
  "email": "ada@example.com",
  "description": "Builds fast websites.",
  "image": "https://example.com/ada.jpg",
  "worksFor": { "@type": "Organization", "@id": "https://example.com/#organization" },
  "knowsAbout": ["Astro", "SEO"],
  "address": {
    "@type": "PostalAddress",
    "addressLocality": "Rostock",
    "addressRegion": "Mecklenburg-Vorpommern",
    "addressCountry": "DE"
  },
  "sameAs": ["https://github.com/ada"]
}
```

Fields you leave out are omitted. A relative `imageUrl` or `url` is completed with `siteUrl`.

## Props

| Prop | Type | Required | Default/fallback | Description |
| --- | --- | --- | --- | --- |
| `id` | `string` | No | – | Output as the person's `@id`, the target for `author`, `creator`, `founder` and similar references in other schemas. |
| `name` | `string` | Yes | – | Full name. |
| `url` | `string` (absolute URL or `/path`) | No | – | Page of the person. |
| `jobTitle` | `string` | No | – | Job title or role. |
| `email` | `string` (email address) | No | – | Contact email address. |
| `description` | `string` | No | – | Short description. |
| `worksFor` | `{ type?, id?, name?, headline?, url? }` | No | – | The organization the person works for (`type` falls back to `Organization`); needs `id` or `url`. |
| `knowsAbout` | `string \| string[]` | No | – | Topics the person is competent in. |
| `address` | `{ streetAddress?, addressLocality, addressRegion?, postalCode?, addressCountry }` | No | – | Postal address; may be as coarse as locality and country. |
| `sameAs` | `string[]` (absolute http(s) URLs) | No | – | Profiles of the same person elsewhere, at least one entry. |
| `imageUrl` | `string` (absolute URL or `/path`) | No | – | Photo, output as `image`. |
| `meta` | `boolean` | No | `true` | `false` keeps this schema out of `generateMeta`: it never drives title, description or image. The JSON-LD is unchanged. See [Meta tags](../../guides/meta-tags/). |
| `changefreq` | `'always' \| 'hourly' \| 'daily' \| 'weekly' \| 'monthly' \| 'yearly' \| 'never'` | No | – | Sitemap hint, see [Sitemap hints](../../guides/meta-tags/#sitemap-hints). |
| `priority` | `number` (0–1) | No | – | Sitemap hint. |

## Rules

Violations fail the build (see [Validation](../../guides/validation/)):

- `name` is required and must not be empty.
- `email` must be a valid email address.
- `worksFor` needs `id` or `url`.
- `address` needs `addressLocality` and `addressCountry`; no other fields are allowed.
- `sameAs` has at least one entry, each an absolute `http(s)` URL.

## Meta tags

A `Person` never drives the page's title, description or image, even with `generateMeta`.
