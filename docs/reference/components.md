---
title: Components
description: All components exported from @casoon/astro-structured-data/components, with the schema.org type they produce and their required props.
order: 2
---

```astro
---
import { ArticleSchema, FAQSchema } from '@casoon/astro-structured-data/components';
---
```

| Component | schema.org type | Required props |
| --- | --- | --- |
| [`ArticleSchema`](../../components/article/) | `BlogPosting` (default), `Article`, `NewsArticle` | `title`, `description`, `datePublished`, `authorName` or `authors` |
| [`FAQSchema`](../../components/faq/) | `FAQPage` (no Google FAQ rich result since May 2026) | `questions` |
| [`ProductSchema`](../../components/product/) | `Product` | `name`, `description`, `imageUrl` |
| [`LocalBusinessSchema`](../../components/local-business/) | `LocalBusiness` or a subtype | `name` (or `defaultLocalBusiness.name`) |
| [`EventSchema`](../../components/event/) | `Event` | `name`, `startDate`; venue and/or `onlineUrl` by `attendanceMode` |
| [`OrganizationSchema`](../../components/organization/) | `Organization` | `name` (or `defaultArticlePublisher.name`) |
| [`WebSiteSchema`](../../components/website/) | `WebSite` | `name` |
| [`WebPageSchema`](../../components/webpage/) | `WebPage` or a variant via `schemaType` | `title` |
| [`ProfilePageSchema`](../../components/profile-page/) | `ProfilePage` | `name` |
| [`CollectionPageSchema`](../../components/collection-page/) | `CollectionPage` | `name`, `description`; `products` or `mainEntity` |
| [`JobPostingSchema`](../../components/job-posting/) | `JobPosting` | `title`, `description`, `datePosted`, `hiringOrganizationName` (or `defaultArticlePublisher.name`); `jobLocation` unless remote |
| [`SoftwareAppSchema`](../../components/software-app/) | `SoftwareApplication`, `WebApplication` or `MobileApplication` | `name` |
| [`RecipeSchema`](../../components/recipe/) | `Recipe` | `name`, `description`, `imageUrl`, `authorName`, `ingredients`, `instructions` |
| [`VideoSchema`](../../components/video/) | `VideoObject` | `name`, `description`, `thumbnailUrl`, `uploadDate`; `contentUrl` or `embedUrl` |
| [`ServiceSchema`](../../components/service/) | `Service` | `name` |
| [`PersonSchema`](../../components/person/) | `Person` | `name` |
| [`ItemListSchema`](../../components/item-list/) | `ItemList` | `items` |
| [`SoftwareSourceCodeSchema`](../../components/software-source-code/) | `SoftwareSourceCode` | `name` |
| [`CreativeWorkSchema`](../../components/creative-work/) | `CreativeWork` or `CreativeWorkSeries` | `name` |
| [`ImageSchema`](../../components/image/) | `ImageObject` with license metadata | `contentUrl` and one of `creator`, `creditText`, `copyrightNotice`, `license` |
| [`DiscussionForumPostingSchema`](../../components/discussion-forum/) | `DiscussionForumPosting` (or `SocialMediaPosting`) | `author`, `datePublished` and one of `text`, `image` |
| [`QAPageSchema`](../../components/qapage/) | `QAPage` with one `Question` | `question` (with `name`) |
| [`CourseSchema`](../../components/course/) | `Course` | `name`, `description` |
| [`EmployerAggregateRatingSchema`](../../components/employer-aggregate-rating/) | `EmployerAggregateRating` | `itemReviewed` (with `name`), `ratingValue`, `ratingCount` or `reviewCount` |
| [`ReviewSchema`](../../components/review/) | `Review` | `itemReviewed` (with `type`, `name`), `authorName`, `reviewBody`, `ratingValue` |
| [`DatasetSchema`](../../components/dataset/) | `Dataset` | `name`, `description` |
| [`BreadcrumbSchema`](../../components/breadcrumbs/) | `BreadcrumbList` | `items` |
| [`AutoBreadcrumbSchema`](../../components/breadcrumbs/) | `BreadcrumbList` from the URL path | – |
| [`Schema`](../../components/schema/) | any, from `item['@type']` | `item` |
| [`SchemaGraph`](../../components/schema/) | the page's `@graph` in graph mode | – |

Every component also accepts `meta` (`false` keeps it out of `generateMeta`) and the sitemap
hints `changefreq` and `priority` (see [Meta tags and sitemap hints](../../guides/meta-tags/)).

Each component has its own page with an example, the JSON-LD it produces, the complete prop
table with types and defaults, and links to its schema.org type and Google's rich result
documentation.

## Generic schema

For schema.org types without a dedicated component, `<Schema>` outputs the object as given.
Only `@type` is required; the editor and `astro check` know the properties of each type:

```astro
<Schema item={{ '@type': 'Book', name: 'Astro Basics', author: { '@type': 'Person', name: 'Ada' } }} />
```

## Examples

The [showcase](../../../showcase/) renders a selection of components with the package during
the build of this site, next to the source they come from.
