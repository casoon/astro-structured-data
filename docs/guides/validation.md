---
title: Validation
description: Which rules the components enforce at build time, and what the build reports afterwards.
order: 1
---

Invalid structured data is never rendered. Every component validates its props against its
Zod schema at render time. Any violation throws and fails the build (or the request, in SSR)
with a message naming the component, the page and the offending fields.

## Rules

- **Unknown props are rejected**, so typos cannot silently drop data. Attributes that belong
  to Astro itself, `slot` (e.g. `<ArticleSchema slot="head" />`) and `data-astro-*`, are
  ignored.
- **Formats:** dates are ISO 8601 (`2026-06-01`, `2026-06-01T18:00:00+02:00`) or `Date`
  objects, completed to a full date-time where Google expects one (see
  [Dates and time zones](#dates-and-time-zones)); impossible days such as `2026-02-30` fail; durations are ISO 8601 (`PT1H30M`); currencies are ISO 4217 (`EUR`); URLs are
  absolute `http(s)` URLs or root-relative paths (`/img.jpg`); text fields must not be empty.
- **Cross-field rules**, e.g. `price` and `priceCurrency` only together, `ratingValue` and a
  count (`reviewCount` or `ratingCount`) only together, image dimensions only with an image, an end date not before
  its start date, at most one of `offers`, `priceRange` and `price`.
- **schema.org objects** passed to `ProductSchema` (`offers`, `brand`, `shippingDetails`,
  `returnPolicy`) and the options `defaultBrand`, `defaultShippingDetails` and
  `defaultReturnPolicy` are checked for their known properties: prices, ISO 4217 currencies,
  ISO 3166 country codes (`DE`), schema.org enumeration values (`InStock` or
  `https://schema.org/InStock`), delivery day ranges, and `merchantReturnDays` for a
  `MerchantReturnFiniteReturnWindow`. An `Offer` needs `price` and `priceCurrency` or a
  `priceSpecification` with both; a shipping rate needs `value` or `maxValue`. Nested
  schema.org types such as `MonetaryAmount` or `DefinedRegion` are added to the output when
  you leave them out. Shipping details or a return policy set on an individual offer win over
  the component props and configured defaults. Further schema.org properties on these objects
  are allowed and passed through unchecked.
- **Location follows attendance mode** for events: `Offline` needs a venue name and address,
  `Online` needs `onlineUrl` and allows no venue (output as `VirtualLocation`), `Mixed` needs
  both.
- **Job locations** follow Google's rules: on-site jobs need `jobLocation`, fully remote jobs
  set `jobLocationType="TELECOMMUTE"` plus `applicantLocationRequirements`.
- **Page-level checks:** all schemas on a page must agree on their sitemap hints, and in graph
  mode a page with schemas must render `<SchemaGraph />` exactly once.

## Dates and time zones

Google reads `datePublished`, `dateModified`, `dateCreated`, `uploadDate`, `expires`,
`validFrom`, `startDate` and `endDate` as date-times and reports values without a time or
time zone as invalid. The JSON-LD therefore always carries both:

- A date only gets midnight in the configured `timeZone`: `2026-11-15` becomes
  `2026-11-15T00:00:00+01:00` with `timeZone: 'Europe/Berlin'`, `2026-11-15T00:00:00Z` with
  the default UTC.
- A time without offset gets the offset of that zone at that time, daylight saving included:
  `2026-07-01T10:00` becomes `2026-07-01T10:00:00+02:00`.
- A full value such as `2026-11-15T10:00:00-05:00` and a `Date` object are output unchanged
  (a `Date` in UTC).
- Event `startDate` and `endDate` may stay a date only, for all-day events. Date fields such as
  `foundingDate`, `priceValidUntil` and the job posting's `datePosted` and `validThrough` stay
  dates.

This applies to every component and to hand-written JSON-LD passed to `Schema`. When a date was
completed and `timeZone` is not set, the integration warns once that UTC was assumed. Set the
zone your dates are meant in:

```js
structuredData({ timeZone: 'Europe/Berlin' })
```

From 3.0, `timeZone` is required.

## No invented values

Components never fill in placeholder data. Where schema.org needs a value, such as the name of
an organisation, it comes from a prop or a configured default (`defaultLocalBusiness`,
`defaultArticlePublisher`), otherwise the build fails. Fields like `employmentType`,
`operatingSystem` or `applicationCategory` are omitted when not set.

## Output escaping

JSON-LD output is escaped so that content cannot break out of the `<script>` block.

## After the build

The integration reads every JSON-LD block in the generated HTML. A block that is not valid
JSON fails the build. Arrays and `@graph` blocks are checked item by item. With `warnOnMissingRecommended` (on by default) it also logs one warning
per missing recommended field and type, nested properties as dot paths:

```
[structured-data] Organization is missing recommended field "sameAs" — add it for richer search results. Disable with warnOnMissingRecommended: false
```

Date-time fields without a time or time zone in JSON-LD the components did not produce (see
[Dates and time zones](#dates-and-time-zones)) are reported the same way, once per type and
field:

```
[structured-data] ProfilePage "dateModified" in team/index.html has no time or time zone: "2026-11-15" — use a full ISO 8601 date-time like "2026-11-15T10:00:00+01:00"
```

Recommended fields are optional props that Google's rich result guidelines list as beneficial;
leaving them out does not break validation. Turn the warnings off with
`structuredData({ warnOnMissingRecommended: false })`.

One recommendation depends on a value: an item with `isAccessibleForFree: false` should mark
its paywalled section with a `hasPart` `WebPageElement` that has a `cssSelector`
(`paywalledSelector` on `ArticleSchema` and `WebPageSchema`). The report lists `hasPart` as
missing when it is not there.
