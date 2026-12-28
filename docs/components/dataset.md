---
title: DatasetSchema
description: Outputs a Dataset with license, coverage and one DataDownload per download format, for Google Dataset Search.
order: 28
---

`DatasetSchema` produces a [`Dataset`](https://schema.org/Dataset): the description of a data
series or table on your page, with one [`DataDownload`](https://schema.org/DataDownload) for each
format it can be downloaded in. Google reads it for [Dataset
Search](https://developers.google.com/search/docs/appearance/structured-data/dataset).

## Example

```astro
---
// src/pages/atmosphere.astro
import Layout from '../layouts/Layout.astro';
import { DatasetSchema } from '@casoon/astro-structured-data/components';
---
<Layout title="Fossil CO₂ emissions">
  <DatasetSchema
    name="Fossil CO₂ emissions by country"
    description="Annual fossil CO₂ emissions by country from 1850 to 2024, in million tonnes."
    url="/atmosphere/"
    creator={{ type: 'Organization', name: 'Global Carbon Project', url: 'https://www.globalcarbonproject.org/' }}
    isBasedOn={{ name: 'Our World in Data: CO₂ emissions', url: 'https://ourworldindata.org/co2-emissions' }}
    license="https://creativecommons.org/licenses/by/4.0/"
    spatialCoverage="World"
    temporalCoverage="1850/2024"
    distribution={[
      { contentUrl: '/data/emissions.csv', encodingFormat: 'text/csv' },
      { contentUrl: '/data/emissions.json', encodingFormat: 'application/json' },
    ]}
  />
</Layout>
```

## Output

```json
{
  "@context": "https://schema.org",
  "@type": "Dataset",
  "name": "Fossil CO₂ emissions by country",
  "description": "Annual fossil CO₂ emissions by country from 1850 to 2024, in million tonnes.",
  "url": "https://example.com/atmosphere/",
  "license": "https://creativecommons.org/licenses/by/4.0/",
  "spatialCoverage": "World",
  "temporalCoverage": "1850/2024",
  "distribution": [
    {
      "@type": "DataDownload",
      "contentUrl": "https://example.com/data/emissions.csv",
      "encodingFormat": "text/csv"
    },
    {
      "@type": "DataDownload",
      "contentUrl": "https://example.com/data/emissions.json",
      "encodingFormat": "application/json"
    }
  ],
  "creator": {
    "@type": "Organization",
    "name": "Global Carbon Project",
    "url": "https://www.globalcarbonproject.org/"
  },
  "isBasedOn": {
    "@type": "CreativeWork",
    "name": "Our World in Data: CO₂ emissions",
    "url": "https://ourworldindata.org/co2-emissions"
  }
}
```

## Props

| Prop | Type | Required | Default/fallback | Description |
| --- | --- | --- | --- | --- |
| `id` | `string` | No | – | Output as the dataset's `@id`, so other nodes can reference it |
| `name` | `string` | Yes | – | Name of the dataset; use a different one for each dataset |
| `description` | `string` (50–5000 characters) | Yes | – | What the data is about |
| `url` | `string` (URL or `/path`) | No | – | Page that describes the dataset, not a download |
| `creator` | `{ type?, id?, name?, headline?, url? }` or an array | Recommended | – | Who created the data (`type` falls back to `Person`); needs `id` or `url` |
| `isBasedOn` | `{ type?, id?, name?, headline?, url? }` or an array | No | – | Source the data was taken or derived from (`type` falls back to `CreativeWork`); needs `id` or `url` |
| `license` | `string` (absolute http(s) URL) | Recommended | – | License of this dataset |
| `spatialCoverage` | `string` or `{ type?, name, id?, url? }`, or an array | No | – | Area the data covers; `type` is `Place` (default), `AdministrativeArea`, `City`, `State` or `Country` |
| `temporalCoverage` | `string` | No | – | Date or period the data covers: `2008`, `1850/2024`, `2013-12-19/..` (open end) |
| `distribution` | `{ contentUrl, encodingFormat }[]` | Recommended | – | One entry per download format: URL of the file (URL or `/path`) and its MIME type |
| `meta` | `boolean` | No | `true` | `false` keeps this schema out of `generateMeta`: it never drives title, description or image. The JSON-LD is unchanged. See [Meta tags](../../guides/meta-tags/). |
| `changefreq`, `priority` | sitemap hints | No | – | See [Meta tags and sitemap hints](../../guides/meta-tags/) |

## Rules

Violations fail the build (see [Validation](../../guides/validation/)):

- `description` must have 50 to 5000 characters, as Google requires.
- Each entry of `distribution` needs `contentUrl` and `encodingFormat`; the format is a MIME type
  such as `text/csv`, and the list must not be empty.
- `license` must be an absolute `http(s)` URL.
- `temporalCoverage` must be an ISO 8601 date or period that does not end before it starts.
- A reference needs `id` or `url`.

Recommended props are the ones Google recommends for datasets. The build report and the Dev
Toolbar have no rules for `Dataset` yet, so a missing one is only listed by
[`validateRecommended`](../../reference/api/#validaterecommended).

Without `license` the dataset has none in the output. It is never taken from the site or from
another dataset on the page, in graph mode either.
