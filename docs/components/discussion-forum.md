---
title: DiscussionForumPostingSchema
description: Outputs a DiscussionForumPosting with author, replies and interaction counts, for a forum thread or a social post.
order: 23
---

`DiscussionForumPostingSchema` produces a
[`DiscussionForumPosting`](https://schema.org/DiscussionForumPosting) (or, with `type`, a
[`SocialMediaPosting`](https://schema.org/SocialMediaPosting)) for the opening post of a thread,
with its replies as nested [`Comment`](https://schema.org/Comment) nodes. It follows Google's
[discussion forum](https://developers.google.com/search/docs/appearance/structured-data/discussion-forum)
markup, which lets Google show forum threads and user-generated discussions as such.

Use it for content that users write in a forum or on a social platform, not for articles or
product reviews that the publisher writes. If the page is one question with answers, use
[`QAPageSchema`](../qapage/) instead. Google recommends putting the full text of the post and of
each comment into the markup where it appears on the page.

## Example

```astro
---
// src/pages/forum/getting-started.astro
import Layout from '../../layouts/Layout.astro';
import { DiscussionForumPostingSchema } from '@casoon/astro-structured-data/components';
---
<Layout title="How do I get started?">
  <DiscussionForumPostingSchema
    headline="How do I get started?"
    text="I just installed the package. Which component do I add first?"
    url="/forum/getting-started/"
    author={{ name: 'Ada', url: '/forum/u/ada/' }}
    datePublished="2026-03-01T09:30:00+01:00"
    isPartOf={{ type: 'WebPage', name: 'Beginners', url: '/forum/beginners/' }}
    commentCount={1}
    interactionStatistic={[{ type: 'Like', count: 5 }, { type: 'Comment', count: 1 }]}
    comment={[
      {
        author: 'Bob',
        datePublished: '2026-03-01T10:15:00+01:00',
        text: 'Start with ArticleSchema.',
        url: '/forum/getting-started/#reply-1',
      },
    ]}
  />
</Layout>
```

## Output

```json
{
  "@context": "https://schema.org",
  "@type": "DiscussionForumPosting",
  "headline": "How do I get started?",
  "text": "I just installed the package. Which component do I add first?",
  "url": "https://example.com/forum/getting-started/",
  "author": { "@type": "Person", "name": "Ada", "url": "https://example.com/forum/u/ada/" },
  "datePublished": "2026-03-01T09:30:00+01:00",
  "commentCount": 1,
  "interactionStatistic": [
    { "@type": "InteractionCounter", "interactionType": "https://schema.org/LikeAction", "userInteractionCount": 5 },
    { "@type": "InteractionCounter", "interactionType": "https://schema.org/CommentAction", "userInteractionCount": 1 }
  ],
  "isPartOf": { "@type": "WebPage", "name": "Beginners", "url": "https://example.com/forum/beginners/" },
  "comment": [
    {
      "@type": "Comment",
      "text": "Start with ArticleSchema.",
      "url": "https://example.com/forum/getting-started/#reply-1",
      "author": { "@type": "Person", "name": "Bob" },
      "datePublished": "2026-03-01T10:15:00+01:00"
    }
  ]
}
```

Dates follow the package's date handling: a date or a date-time without time zone is completed
with the `timeZone` option, also inside the comments (see [Options](../../reference/options/)).
A `url` or `image` that starts with `/` becomes an absolute URL.

## Props

| Prop | Type | Required | Default/fallback | Description |
| --- | --- | --- | --- | --- |
| `type` | `'DiscussionForumPosting' \| 'SocialMediaPosting'` | No | `'DiscussionForumPosting'` | The `@type` of the node |
| `id` | `string` | No | – | Output as the post's `@id` |
| `headline` | `string` | No (recommended) | – | Title of the post; do not build it from the text |
| `text` | `string` | One of `text`, `image` | – | Full text of the post |
| `image` | URL, image object or an array of both | One of `text`, `image` | – | Inline images of the post (not icons or avatars); an image object takes `url` and the details and license fields of [`ImageSchema`](../image/) |
| `url` | `string` (URL or `/path`) | No (recommended) | – | Canonical URL of the discussion; for a thread over several pages, the first page |
| `author` | `string` or `{ name, type?, url?, id? }` | Yes | – | A name (output as `Person`) or an object; `type` is `'Person'` (default) or `'Organization'`; `url` is the profile page |
| `datePublished` | `string \| Date` | Yes | – | ISO 8601 date or date-time |
| `dateModified` | `string \| Date` | No | – | Must not be before `datePublished` |
| `isPartOf` | `{ type?, id?, name?, headline?, url? }` | No | – | Section such as a subforum (`type` falls back to `CreativeWork`); needs `id` or `url` |
| `creativeWorkStatus` | `'Deleted'` | No | – | For a removed post kept for context |
| `commentCount` | `number` (integer ≥ 0) | No | – | Number of comments |
| `interactionStatistic` | `{ type, count }[]` | No | – | `type` is `'Like'`, `'Dislike'`, `'View'`, `'Comment'`, `'Reply'` or `'Share'`; output as `InteractionCounter` with `…Action` |
| `comment` | `Comment[]` | No | – | Replies in page order, see below |
| `meta` | `boolean` | No | `true` | `false` keeps this schema out of `generateMeta`: it never drives title, description or image. The JSON-LD is unchanged. See [Meta tags](../../guides/meta-tags/). |
| `changefreq`, `priority` | sitemap hints | No | – | See [Meta tags and sitemap hints](../../guides/meta-tags/) |

### Comment

A comment takes `author` and `datePublished` (required), one of `text` or `image` (required),
and optionally `id`, `dateModified`, `url`, `creativeWorkStatus`, `commentCount`,
`interactionStatistic` and its own `comment` list for nested replies, to any depth. Omit `url`
when it only repeats the URL of the post. No other properties are allowed.

## Rules

Violations fail the build (see [Validation](../../guides/validation/)):

- `author` (with a name), `datePublished` and one of `text` or `image` are required, in the post
  and in every nested comment. Google lets a post without any of them stand for another page
  through an external `url`; the component does not support that case.
- `dateModified` must not be before `datePublished`.
- `isPartOf` needs `id` or `url`; `comment` and `interactionStatistic` need at least one entry;
  counts are whole numbers from 0.
- Recommended fields `headline` and `url` are reported after the build when missing, unless
  `warnOnMissingRecommended` is off.

`video` and `sharedContent` of the Google documentation are not available as props.

A forum post never drives the page's meta tags.
