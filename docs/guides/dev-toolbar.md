---
title: Dev Toolbar and build report
description: Inspect the structured data of a page while you develop, and read what the build reports about missing properties.
order: 5
---

The components stop wrong data. Two more tools help with data that is valid but incomplete:
a panel in the Astro Dev Toolbar while you develop, and a report after every build.

## The Structured Data panel

In `astro dev`, the integration adds a **Structured Data** panel to the Astro Dev Toolbar. It
reads every JSON-LD block of the current page, including the `@graph` block in
[graph mode](../graph-mode/), and shows one card per schema:

- **A search result preview** for the type: an article with thumbnail and date, a product
  with rating, price and stock, a breadcrumb trail, an event with date and venue, a job card
  with location, employment type and salary, a local business with phone, address and hours,
  a software app with rating, operating system and category.
- **Checks** for the properties the type needs, the ones Google recommends, and vocabulary
  problems, from the same [web-checks](https://casoon.github.io/barrierlab/docs/packages/web-checks/)
  rules the build report uses. They run in the browser as WebAssembly, loaded when you open the
  panel.
- **Copy JSON-LD**, a link to the [schema.org validator](https://validator.schema.org/) and
  the raw JSON.

Types web-checks has no rules for, for example from the generic `<Schema>`, are listed as
*Not checked*, never as *Valid*. The previews cover Article, BlogPosting, NewsArticle, FAQPage,
Product, CollectionPage, BreadcrumbList, LocalBusiness, Event, Organization, WebSite,
ProfilePage, JobPosting, SoftwareApplication, Recipe and VideoObject. For an `@type` array such as
`['BlogPosting', 'LearningResource']` the panel uses the first type it knows.

Markup Google no longer turns into a rich result is marked "No rich result anymore" on its
card: `FAQPage` (retired 7 May 2026) and a `WebSite` with a `SearchAction` (sitelinks search box,
retired November 2024). Such markup stays valid schema.org and is still checked. FAQPage is
listed with its questions. A node with `isAccessibleForFree: false` and no paywalled section
(`hasPart` with a `WebPageElement` and `cssSelector`) gets a warning. A date-time without a
time zone and a collection whose list mixes item types get a warning from the panel itself.

The panel exists only in the dev server. It adds nothing to a build and no JavaScript to
your pages. Values from the page are inserted as text, so content from a CMS cannot inject
markup into the panel.

## The build report

After `astro build`, the integration reads every JSON-LD block in the HTML files the build
wrote.

- **Invalid JSON fails the build** with the file name. The components always write valid
  JSON; this catches blocks a layout writes by hand.
- **Missing required and recommended properties**, vocabulary issues, duplicate types and
  retired features come from web-checks and are listed once per type and property, across all
  pages ([details](../validation/#after-the-build)). With `siteProfile` the report also lists
  usual types no page carries. Nested properties appear as dot paths:

```
[structured-data] Organization is missing recommended field "sameAs" in index.html — add it for richer search results. Disable with warnOnMissingRecommended: false
[structured-data] BlogPosting is missing recommended field "publisher.logo" in blog/post/index.html — add it for richer search results. Disable with warnOnMissingRecommended: false
```

Recommended fields are optional: leaving them out never fails the build. Fields that a
configured default fills in, such as `defaultBrand` or `defaultArticlePublisher`, count as
present. Turn the list off with:

```js
structuredData({ warnOnMissingRecommended: false })
```

The same check is available in your own code as
[`validateRecommended`](../../reference/api/#validaterecommended), for example to report
missing fields in a CMS preview.

## Which tool for what

| Question | Where |
| --- | --- |
| Is the data valid at all? | The component, at render time ([Validation](../validation/)) |
| What does the page output, and how could it look in search? | Dev Toolbar panel |
| Which required or recommended properties are missing across the site? | Build report |
| Does Google accept the page for a rich result? | Google's Rich Results Test on the deployed page |
