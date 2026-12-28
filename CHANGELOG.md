# Changelog

All notable changes to this project are documented in this file. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Entries before 2.0.1 were
reconstructed from the commit history.

## [Unreleased]

## [2.15.0] - 2026-12-28

### Added

- **Dataset:** `DatasetSchema` describes a dataset with creator, source, license and coverage, and one `DataDownload` per download format. `validateRecommended('Dataset', …)` lists missing recommended props. Details: [DatasetSchema](https://casoon.github.io/astro-structured-data/docs/components/dataset/).
- **Schema:** the `item` of `Schema` is typed by its `@type`: the editor suggests its properties, and `astro check` reports misspelled ones. Other vocabularies stay possible, and `SchemaItem` types an object in a variable. Details: [Types](https://casoon.github.io/astro-structured-data/docs/components/schema/#types).

### Changed

- **Pages:** the project site uses the current shared theme (0.30.4).
- **Schema:** `astro check` can now report errors in an existing `item`, such as a property schema.org does not define for the type. The build and the output are unchanged.

### Fixed

- **Breadcrumbs:** with `build.format: 'file'`, `AutoBreadcrumbSchema` no longer shows `.html` in the name of the last entry or adds one for `index.html`; `labels` and `ignoreSegments` match with or without it. A path segment such as `constructor` gets its name.
- **Dev Toolbar:** the panel loads when the project path contains a space; before, no toolbar app loaded at all.
- **Dev Toolbar:** the previews show the job title and salary unit, the length of videos from one hour on, and stock only for products with an offer. An `employmentType` list, numeric calories or a rating above 5 without `bestRating` no longer break the panel.
- **Docs:** the component pages say that root-relative URLs are completed with `siteUrl` and show them that way.
- **JobPosting, WebPage:** a hiring organization or publisher with another name than `defaultArticlePublisher` no longer gets the configured logo and the site's URL. Pass `hiringOrganizationUrl` and `hiringOrganizationLogo`, or `url` and `logo` of `publisher`. Details: [JobPosting](https://casoon.github.io/astro-structured-data/docs/components/job-posting/#rules).
- **Meta tags:** `WebPageSchema` with `schemaType="SearchResultsPage"` gets its meta tags, including `robots`; a `noindex` was dropped before.
- **Recipe:** `calories` with another unit (`"250 kcal"`) is output unchanged instead of as `250 kcal calories`.
- **Schema:** a `Date` in hand-written JSON-LD is output as an ISO string instead of `{}`.
- **Validation:** the order of two dates no longer depends on the time zone of the machine that builds the site when only one of them has an offset.

## [2.14.1] - 2026-12-11

### Changed

- **Build:** a missing recommended field names the first page that has the gap, as the required-property warnings already do.

## [2.14.0] - 2026-12-11

### Added

- **Breadcrumbs:** `AutoBreadcrumbSchema` takes `id`, output as `@id`, so a `WebPageSchema` can reference the trail with `breadcrumb`.
- **WebPage:** `primaryImageOfPage` (a URL or the image object form of `image`), which Google recommends on a `CollectionPage`.
- **Organization, LocalBusiness:** `logoWidth` and `logoHeight` output the size of the logo; `defaultLocalBusiness` can carry them too.

### Changed

- **Build:** the hint to add `bestRating` and `worstRating` no longer appears for a `ratingValue` from 1 to 5, the scale Google assumes; percentages, fractions and other scales keep it.
- **Build:** the note on features that depend on the page names the actual condition (a carousel for item lists, a merchant listing for products) instead of always saying merchant listing.

### Fixed

- **Build:** a reference to a node of the same page (`mainEntity: { "@id": … }` pointing at a `Person` in the same `@graph`) is read as that node, so its fields no longer count as missing.
- **Build:** an `ItemList` entry whose URL sits in its embedded `item` no longer reports a missing `url`.
- **Components:** an invalid prop inside a union (for example `offers` of `ServiceSchema`) is reported with the real problem and its path (`Required when "priceCurrency" is set` at `offers.price`) instead of `Invalid input at offers`.

## [2.13.0] - 2026-12-11

### Added

- **Options:** `siteProfile` (`'company'`, `'local_business'`, `'blog'`, `'shop'`, `'software'`,
  `'agency'`, `'docs'`, `'event'`, `'association'`, `'person'`, `'none'`, or
  `{ type, ignore }`) names the kind of website; the build hints at usual types no page carries.
  Hints only, never an abort.
- **Build:** the checks come from web-checks (`@casoon/structured-data-wasm`), the same rules
  astro-post-audit and auditmysite use: missing required and recommended properties per rich-result
  feature, vocabulary issues, duplicate types and a note for retired features such as `FAQPage`.
  Each message is logged once across all pages and never fails the build.

### Changed

- **Breadcrumbs:** `BreadcrumbSchema` and `AutoBreadcrumbSchema` render nothing when the trail
  has only one entry (for example `AutoBreadcrumbSchema` on the home page), since Google shows a
  breadcrumb trail from two entries on.
- **Build:** missing recommended properties now follow the web-checks rules instead of the
  `recommended()` markers in the Zod schemas, so the list differs for some types (for example
  `Organization` asks for `url`, `logo` and `address`). `validateRecommended` and
  `missingRecommended` in `/zod` are unchanged.
- **Build:** a missing property Google requires reads as the consequence, for example
  `Event: Google shows no event rich result without "startDate"`. Product, LocalBusiness and
  SoftwareApp document which props a rich result needs, for example
  [Product](https://casoon.github.io/astro-structured-data/docs/components/product/#rich-result).
- **Dev Toolbar:** the panel runs the web-checks rules in the browser (WebAssembly, loaded when the
  panel opens) and shows required, recommended and vocabulary findings; its own copies of these
  rules are gone.

### Fixed

- **Dev Toolbar:** the Google preview of Product, Event, FAQ, Software, Recipe and other cards with a
  description no longer overflows the call stack, which stopped the remaining cards from rendering.

## [2.12.0] - 2026-12-11

### Added

- **Aggregate ratings:** `ratingCount` as an alternative or addition to `reviewCount`, and
  `bestRating` and `worstRating` for a rating on another scale, on `ProductSchema`,
  `LocalBusinessSchema` (also in `defaultLocalBusiness`), `SoftwareAppSchema`,
  `OrganizationSchema`, `EventSchema`, `CreativeWorkSchema`, `CourseSchema` and `RecipeSchema`;
  `ratingValue` needs one of the two counts.
- **Ratings:** `ratingValue` of an aggregate rating and of a review also takes a percentage
  (`"60%"`) or a fraction (`"6/10"`, `"6 / 10"`), as Google's review snippet guidelines allow.

- **ServiceSchema:** new component for a `Service` with `provider`, `areaServed`, `audience`,
  `offers` (also as price range via `priceSpecification`) and `mainEntityOfPage`.
- **PersonSchema:** new component for a `Person` as a node of its own with a fixed `id`
  (`jobTitle`, `worksFor`, `knowsAbout`, `address`, `sameAs`, `imageUrl`).
- **References:** components accept links to other nodes by `id` or `url` (`author`, `publisher`,
  `creator`, `about`, `mainEntity`, `isPartOf`, `founder`) wherever schema.org knows the
  property. The table in
  [Graph mode](https://casoon.github.io/astro-structured-data/docs/guides/graph-mode/) lists
  which component takes which.
- **LocalBusinessSchema:** `alternateName`, `legalName`, `logoUrl`, `vatID`, `taxID`,
  `knowsAbout` and `contactPoint`, also in `defaultLocalBusiness`, so one node can be
  organization and local business at once, for example a `ProfessionalService`.
- **ItemListSchema:** new component for an `ItemList` whose entries are summary links
  (`url`), embedded nodes (`item`) or references (`reference`), also usable as a carousel.
- **SoftwareSourceCodeSchema:** new component for a `SoftwareSourceCode` node with
  `codeRepository`, `programmingLanguage`, `license`, `author` and `subjectOf`.
- **CreativeWorkSchema:** new component for a `CreativeWork` or, with `type`, a
  `CreativeWorkSeries` with `about`, `creator`, `mainEntityOfPage` and `hasPart`.
- **CollectionPageSchema:** `mainEntity` for a list of any items, `author` and
  `primaryImageOfPage`.
- **SoftwareAppSchema:** `type` (`SoftwareApplication`, `WebApplication` or
  `MobileApplication`) and `inLanguage`.
- **LocalBusinessSchema:** `offers` per `offerCatalog` item, output on the offered service.
- **AutoBreadcrumbSchema:** `trailingSlash` (`always`, `never` or `ignore`); the default is the
  `trailingSlash` setting of the Astro config.

- **DiscussionForumPostingSchema:** new component for a `DiscussionForumPosting` (or
  `SocialMediaPosting`) with `author`, `text` or `image`, nested `comment` replies,
  `interactionStatistic` (likes, views, comments, shares) and `isPartOf`.
- **QAPageSchema:** new component for a `QAPage` with one `Question`, its `acceptedAnswer` and
  `suggestedAnswer` entries and an `answerCount` that defaults to the answers given. It is the
  Q&A page markup, not an FAQ.
- **CourseSchema:** new component for a `Course` with `provider`, also usable as embedded item
  of `ItemListSchema` for Google's course list.
- **EmployerAggregateRatingSchema:** new component for an `EmployerAggregateRating` with
  `itemReviewed`, `ratingValue`, `ratingCount` or `reviewCount`, `bestRating` and
  `worstRating`.
- **ReviewSchema:** new component for a single `Review` of an item of a type Google supports for
  review snippets.
- **Reviews:** `reviews` (and `ratingValue` with `reviewCount` where missing) on
  `LocalBusinessSchema`, `OrganizationSchema`, `EventSchema`, `RecipeSchema`,
  `SoftwareAppSchema`, `CreativeWorkSchema` and `CourseSchema`; a review also takes
  `worstRating`. `ProductSchema` output is unchanged. The docs explain Google's rules on
  self-serving reviews.
- **ImageSchema:** new component for an `ImageObject` with license metadata (`license`,
  `acquireLicensePage`, `creditText`, `creator`, `copyrightNotice`) for Google's image
  metadata; needs `contentUrl` and one of `creator`, `creditText`, `copyrightNotice` or
  `license`.
- **Image metadata:** `ArticleSchema` (`imageUrl`), `WebPageSchema` (`image`) and
  `CollectionPageSchema` (`primaryImageOfPage`) also take an image object with the same
  license fields instead of a URL; with them the output carries `contentUrl`.
- **Paywall:** `ArticleSchema` and `WebPageSchema` take `paywalledSelector` (one CSS selector or
  several) and output a `hasPart` `WebPageElement` with `isAccessibleForFree: false` and
  `cssSelector` per selector, next to the `hasPart` references. It needs
  `isAccessibleForFree={false}`.
- **Build check, Dev Toolbar:** `isAccessibleForFree: false` without a paywalled `hasPart`
  element is reported as missing.

### Changed

- **Reviews:** an `authorName` of 100 characters or more is rejected, because Google does not
  use such a review for review snippets.
- **FAQSchema, WebSiteSchema:** the docs and the Dev Toolbar state that Google no longer shows
  FAQ rich results (since 7 May 2026) or the sitelinks search box (`searchQueryInput`, since
  November 2024); the Dev Toolbar marks both as "No rich result anymore". The markup stays
  valid schema.org and both props keep working.
- **CollectionPageSchema:** `products` is optional when `mainEntity` is given; a page with
  neither still fails the build.
- **AutoBreadcrumbSchema:** with `trailingSlash: 'always'` or `'never'` in the Astro config, the
  item URLs now follow it; set `trailingSlash="ignore"` on the component to keep the earlier
  URLs.
- **ArticleSchema:** the error for a missing author names `author` as well.
- **Pages:** the project site uses the current shared theme (0.27.0).
- **Pages:** the footer links the matching CASOON service page.

### Fixed

- **Dev Toolbar:** The star preview maps ratings on other scales (`bestRating`/`worstRating`),
  percentages and fractions to Google's five stars and counts `ratingCount` when `reviewCount`
  is missing.

## [2.11.0] - 2026-12-10

### Added

- **Build check, Dev Toolbar:** date-time fields without time or time zone are reported.
- **Options:** `timeZone` (IANA, default UTC) for completing dates.
- **Pages:** German start page at [`/de/`](https://casoon.github.io/astro-structured-data/de/),
  with a language switch in the header; docs, examples and changelog stay English.
- **Pages:** the start page ends with a reading path into the documentation (installation,
  quickstart, setups by kind of site, all components).

### Changed

- **Dates:** date-time fields such as `datePublished`, `dateModified` and `uploadDate` are
  always output with time and time zone; a date only gets midnight in `timeZone`. Details:
  [Dates and time zones](https://casoon.github.io/astro-structured-data/docs/guides/validation/#dates-and-time-zones).
- **Docs:** the compatibility table lists the Astro range per package version; the Node.js
  minimum follows the Astro version, as the start page now says too.
- **Pages:** the project site uses the current shared theme (0.23.2).

### Deprecated

- **Options:** running without `timeZone` while dates are completed logs a warning; from 3.0
  `timeZone` is required.

### Fixed

- **Dates:** a date-time with offset but without seconds, such as `2026-11-15T10:00+01:00`, is
  accepted.
- **Docs:** the component pages list every prop, including those added in 2.8.0–2.10.0 and
  `meta` on every component. See
  [Components](https://casoon.github.io/astro-structured-data/docs/reference/components/).
- **Docs:** the ProfilePage output shows `publishingPrinciples`, `dateCreated` and
  `dateModified` on the ProfilePage, not on `mainEntity`.


## [2.10.0] - 2026-12-02

### Added

- **All components and `Schema`:** `meta={false}` keeps a schema out of `generateMeta`. An
  `EventSchema` teaser on a start page no longer replaces the page's description, `og:title`
  and `og:image`; the `WebPage` drives them instead. The JSON-LD is unchanged.

## [2.9.0] - 2026-11-30

### Added

- **EventSchema:** `validFrom` (on the offer) and `performer.type` (`Person`, `Organization` or
  `PerformingGroup`).

## [2.8.0] - 2026-11-28

### Added

- **OrganizationSchema:** `alternateName`, `legalName`, `description`, `foundingDate`, `vatID`,
  `taxID`, `knowsAbout`, `areaServed` and `contactPoint`.
- **WebSiteSchema:** `alternateName` (Google site names), `description`, `inLanguage` and
  `publisher`.
- **WebPageSchema:** `schemaType` for subtypes such as `AboutPage`, `ContactPage` and
  `ItemPage`, and a `breadcrumb` reference.
- **ArticleSchema:** several images in `imageUrl`, structured `authors` (with `url`, `id`,
  `jobTitle`, `sameAs`) and `speakable`.
- **LocalBusinessSchema:** `openingHoursSpecification`.
- **ProfilePageSchema:** `dateCreated`, `dateModified`, `url`, `alternateName`, `identifier`,
  `jobTitle`, `worksFor`, `knowsAbout` and `mainEntityType`.
- **Dev Toolbar:** warns when a `BreadcrumbList` has fewer than two items.

### Changed

- **JSON-LD:** root-relative paths such as `/img.jpg` in URL fields are resolved against
  `siteUrl`, so the output always contains absolute URLs.
- **WebSiteSchema:** `searchQueryInput` is marked as deprecated.
- **Pages:** the start page leads with what structured data is for and with full-site coverage.
- **Docs:** the compatibility table covers 2.7.x.

### Fixed

- **ProfilePageSchema:** `publishingPrinciples` sits on the `ProfilePage` instead of the
  `Person`, where schema.org does not define it.

## [2.7.0] - 2026-11-27

### Added

- **LocalBusinessSchema:** `type` sets a schema.org subtype such as `Physiotherapy` or
  `AutoDealer`; `ratingValue`, `reviewCount` and `offerCatalog` add a rating and a catalog of
  services. Details: [LocalBusinessSchema](https://casoon.github.io/astro-structured-data/docs/components/local-business/#business-type).

### Changed

- **Meta tags, build report, Dev Toolbar:** LocalBusiness subtypes are handled like
  `LocalBusiness`.
- **Pages:** the start page shows key figures read from the package, the build error of an
  invalid event as rendered by the package, the derived meta tags and the Zod schemas for
  content, and what the package does not do.
- **Docs:** the compatibility table covers 2.6.x.

## [2.6.0] - 2026-11-27

### Added

- **LocalBusinessSchema:** `areaServed` names the area a business serves, as text or as a
  `Place`, `AdministrativeArea`, `City`, `State` or `Country`; `founder` references the founder
  by `@id` or `url`. Both can be set in `defaultLocalBusiness`.
  Details: [LocalBusinessSchema](https://casoon.github.io/astro-structured-data/docs/components/local-business/#service-area-and-founder).

### Changed

- **Pages:** the project site uses the current shared theme (0.19.0).

## [2.5.0] - 2026-11-25

### Added

- **ArticleSchema:** `about` and `mentions` reference the topic of an article and the things it
  refers to by `@id` or `url`, with a free `type` that falls back to `Thing`.
  Details: [ArticleSchema](https://casoon.github.io/astro-structured-data/docs/components/article/#topic-of-the-article).

### Changed

- **Docs:** the README names the author and links the background article on Insights (in German).
- **Pages:** the project site uses the current shared theme (0.18.0).

## [2.4.1] - 2026-11-11

### Changed

- **Docs:** the README is a short overview that links to the documentation on the project site;
  everything it explained before is in the docs. The graph mode and on-demand rendering guides
  show how graph mode works and the measured time to first byte as diagrams.
- **npm:** the package's homepage is the project site on GitHub Pages instead of the retired
  product page.
- **Pages:** the project site uses the current shared theme (0.12.10).
- **Project site:** search result cards and source labels meet 4.5:1 contrast again with the
  current theme, and the terminal scenes are rebuilt with castwright 0.6.

## [2.4.0] - 2026-11-11

### Changed

- **Dependencies:** zod 4.6.7 and schema-dts 2.1.0 in the lockfile; tests run on Astro 7.4.
- **Middleware:** without `useGraph` and `generateMeta`, pages rendered on demand stream instead
  of being buffered; sitemap-hint conflicts are still detected, and an error found after the first
  chunk breaks off the response.
  Details: [On-demand rendering](https://casoon.github.io/astro-structured-data/docs/guides/on-demand-rendering/).
- **Pages:** the project site uses the current shared theme (0.12.6), chartlet 0.23 and Astro 7.4.
- **Project site:** the footer follows the page language instead of always showing German text,
  and the start page now carries a release teaser and an FAQ (theme 0.11.1).
- **WebSiteSchema:** docs and README describe `searchQueryInput` as schema.org `SearchAction`
  markup; Google no longer shows the sitelinks search box (since 21 November 2024).
- **Contributors:** `npm run test:compat` runs the full test suite against Astro 5 and Astro 6
  with their matching Node adapter; `npm run bench:ssr` measures time to first byte and memory of
  on-demand pages.

### Fixed

- **ArticleSchema:** `mainEntityOfPage` refers to the same page `@id` as a `WebPageSchema` with an
  explicit `url`, whichever component renders first and with or without graph mode.
- **Build check:** JSON-LD blocks containing `null` no longer crash the build; other entries that
  are not objects are reported with their file.
- **Dev Toolbar:** offers are checked by their own type, also inside an `offers` array, and prices
  in `priceSpecification` are accepted.
- **LocalBusinessSchema:** `parentOrganization` and `subOrganization` from `defaultLocalBusiness`
  apply when the props are not set.
- **Middleware:** pages rendered through a rewrite (`next('/target')`, `context.rewrite()`) keep
  their JSON-LD graph and generated meta tags.
- **WebSiteSchema:** the SearchAction `query-input` names the same placeholder as `urlTemplate`,
  whatever `searchQueryInput` is.

## [2.3.1] - 2026-10-26

### Added

- **Releases:** the Release workflow publishes the package to npm through trusted publishing, after approval in the `npm` environment — no npm token is stored anywhere and the package carries a provenance statement.

### Changed

- **Project site:** a shorter hero title, and a 54-column terminal scene on phones so the build
  output stays readable; theme 0.8.3.

## [2.3.0] - 2026-10-24

### Added

- **Linked data:** `id` outputs the `@id` of the main entity on `ArticleSchema`, `ProductSchema`,
  `EventSchema`, `RecipeSchema`, `VideoSchema`, `SoftwareAppSchema`, `JobPostingSchema`,
  `CollectionPageSchema`, `FAQSchema` and `BreadcrumbSchema`, so other nodes can link to it.
  Details: [Graph mode](https://casoon.github.io/astro-structured-data/docs/guides/graph-mode/#linking-nodes).
- **Linked data:** relations take a reference with `id` or `url` and a free `type`: `isPartOf` /
  `hasPart` (articles, pages, recipes, videos, apps, collection pages), product variants and
  related products, `parentOrganization` / `subOrganization`, `superEvent` / `subEvent`.
  Details: [Graph mode](https://casoon.github.io/astro-structured-data/docs/guides/graph-mode/#linking-nodes).

### Changed


- **Contributors:** the dev toolbar app is split into modules under `src/toolbar/`; its
  behavior is unchanged.
- **Contributors:** the showcase on the project page shows each example as a search result
  illustration above its JSON-LD.
- **Contributors:** `demo/` is reduced to one playground page with all schema components; the
  project page examples live in `examples/`.

## [2.2.0] - 2026-10-23

### Added

- **Linked data:** `@id` for the entities other items link to, so in graph mode all items point
  to the same organization, website, business or person: `publisherId`, `publisher.id`, `id`,
  `organizer.id`, `performer.id`, `hiringOrganizationId`, `authorId` and
  `defaultArticlePublisher.id` / `defaultLocalBusiness.id` on the matching components.

### Changed

- **WebPageSchema:** outputs its URL as `@id`, the same value `ArticleSchema` uses for
  `mainEntityOfPage`, so in graph mode both refer to one node.

## [2.1.0] - 2026-10-14

### Breaking

- **ProductSchema:** validates `offers`, `brand`, `shippingDetails` and `returnPolicy` (and the
  `defaultBrand`, `defaultShippingDetails`, `defaultReturnPolicy` options): prices, ISO 4217
  currencies, ISO 3166 country codes, schema.org enumerations, day ranges. An `Offer` needs
  `price` and `priceCurrency` or a `priceSpecification`. Data that passed before may now fail
  the build.

### Added

- **Utils:** `validateRecommended(type, data, options?)` counts configured defaults
  (`defaultBrand`, `defaultArticlePublisher`, `defaultLocalBusiness`).

### Changed

- **Dev Toolbar:** types without checks show *Not checked* instead of *Valid*; remote jobs
  (`TELECOMMUTE`) no longer warn about `jobLocation`; Article fields are labelled recommended;
  the FAQ preview notes that Google retired FAQ rich results in May 2026; `@type` arrays are
  checked by their known type.

### Fixed

- **AutoBreadcrumbSchema:** decodes percent-encoded segments for names, `labels` and
  `ignoreSegments`; URLs keep the encoded path.
- **Build check:** finds JSON-LD in every valid attribute spelling (before,
  `type='application/ld+json'` was skipped), checks every item of a top-level array and
  recognises `@type` arrays.
- **Graph mode:** deduplicates identical schemas with an `@type` array and keeps a custom
  `@context` on its node instead of dropping it.
- **HTML parsing:** meta tag insertion and the build check use a WHATWG tokenizer instead of
  regular expressions. Markup inside comments, scripts, styles, `<title>`, `<textarea>` or
  `<template>` is no longer taken for real tags.
- **Meta tags:** `robots`, `hreflang` and the canonical URL come from the page schemas
  (e.g. a FAQPage next to a WebPage) even when an Article or Product is primary; robots
  directives are merged, so a `noindex` WebPage keeps its `noindex`.
- **Meta tags:** root-relative image and video URLs resolve against the origin when `siteUrl`
  has a sub-path, and `og:url` follows a canonical link the page sets itself.
- **Meta tags:** `video:duration` and the reading time accept ISO 8601 durations with days and
  weeks; durations with years or months are left out.
- **Meta tags:** a page's own `og:image` suppresses the schema image's size, type, alt and
  `twitter:image`.
- **Meta tags:** `article:author` lists the authors' profile URLs, not their names; the name
  stays in `<meta name="author">`.
- **ProductSchema:** shipping details and return policies on an offer win over the props and
  configured defaults, which only fill in; missing nested types (`MonetaryAmount`,
  `DefinedRegion`, …) are added as in Google's merchant listing examples.
- **Validation:** an invalid date names the expected format; `validateRecommended` no longer
  asks for `price` and `priceCurrency` when `offers` or `priceRange` is set.

### Security

- **Dev Toolbar:** schema values are inserted as text instead of HTML, so CMS content cannot
  inject markup into the panel.

## [2.0.1] - 2026-09-10

### Fixed

- **Validation:** strict prop validation ignores Astro's own attributes (`slot`,
  `data-astro-*`), so `<ArticleSchema slot="head" />` works again.

## [2.0.0] - 2026-09-10

### Breaking

- **EventSchema:** venue props depend on `attendanceMode`.
- **Graph mode:** a page with schemas must render `<SchemaGraph />` exactly once; it only marks
  where the `@graph` goes.
- **Middleware:** meta tags and the `@graph` block are produced after the page has rendered;
  HTML responses are buffered, not streamed, and tags the page defines win.
- **Options:** validated strictly; a missing site URL throws.
- **Schema:** no invented values: `LocalBusinessSchema` and `OrganizationSchema` need a name,
  `JobPostingSchema` a hiring organisation and `baseSalary.unit`; `employmentType`,
  `operatingSystem`, `applicationCategory` and `reviewCount` are no longer defaulted.
- **Validation:** props are validated against the Zod schemas at render time; invalid or
  unknown props fail the build.

### Added

- **Build check:** invalid JSON-LD in the build output fails the build.
- **Contributors:** vitest suite with the Astro container API and end-to-end tests against a
  static build, the dev server and Node SSR.
- **EventSchema:** `onlineUrl`, output as `VirtualLocation` (Online) or `Place` plus
  `VirtualLocation` (Mixed).
- **Sitemap:** `changefreq` and `priority` hints on every component; conflicting hints fail
  the build.

### Security

- **JSON-LD:** output is escaped so content cannot break out of the script block.

## [1.5.1] - 2026-07-02

### Fixed

- **Graph mode:** graph store and meta tag deduplication are scoped to the page path, so
  schemas no longer leak across pages in static builds.

## [1.5.0] - 2026-06-23

### Added

- **Astro:** Astro 7 support (peer dependency `^5.0.0 || ^6.0.0 || ^7.0.0`).

### Changed

- **Dependencies:** updated to zod 4, schema-dts 2 and TypeScript 6.

## [1.4.1] - 2026-06-12

### Added

- **EventSchema:** `url`, `organizer`, `performer`.
- **JobPostingSchema:** `identifier`, `directApply`, `jobLocationType`,
  `applicantLocationRequirements`; `jobLocation` optional for remote jobs.
- **LocalBusinessSchema:** `url`, `description`, `email`, `sameAs`.
- **SoftwareAppSchema:** `description`, `url`.
- **VideoSchema:** `publisher`; `contentUrl` or `embedUrl` required.

## [1.4.0] - 2026-06-02

### Added

- **RecipeSchema, VideoSchema:** new components, with Dev Toolbar previews and build warnings.

## [1.3.0] - 2026-06-02

### Added

- **AutoBreadcrumbSchema:** `ignoreSegments`, `prependBreadcrumbs`, `appendBreadcrumbs`.
- **Build check:** `validateRecommended()` and the `warnOnMissingRecommended` option.
- **Dev Toolbar:** rich result previews, copy JSON-LD, schema.org validator link.
- **Utils:** `calculateReadingTime` in the `./utils` export.
- **Validation:** Zod schemas for all components.

## [1.2.0] - 2026-06-01

### Added

- **ArticleSchema:** more props.
- **WebPageSchema:** new component.

## [1.1.3] - 2026-06-01

### Fixed

- **Meta tags:** generated only for primary schema types, without duplicates.

## [1.1.1] - 2026-06-01

### Added

- **Options:** `siteName`, `locale`, `twitterSite`, `twitterCreator`.

## [1.1.0] - 2026-06-01

### Added

- **Options:** `generateMeta` generates meta tags from the schemas.

## [1.0.1] - 2026-06-01

### Fixed

- **Packaging:** the `./components` export points to compiled JavaScript, fixing Rollup errors
  in consuming projects.

## [1.0.0] - 2026-06-01

### Added

- **Schema:** first release: components for Article, FAQ, Product, LocalBusiness, Event,
  Organization, WebSite, Breadcrumb, ProfilePage, CollectionPage, JobPosting and SoftwareApp.
