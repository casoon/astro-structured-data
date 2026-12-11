---
title: QAPageSchema
description: Outputs a QAPage with one Question, its accepted answer and suggested answers, for pages where users answer a question.
order: 24
---

`QAPageSchema` produces a [`QAPage`](https://schema.org/QAPage) whose `mainEntity` is one
[`Question`](https://schema.org/Question) with `acceptedAnswer` and `suggestedAnswer`
[`Answer`](https://schema.org/Answer) nodes. It follows Google's [Q&A
page](https://developers.google.com/search/docs/appearance/structured-data/qapage) markup. Use it on a page
that is about one question that users can answer, such as a support forum thread or a
question-and-answer site.

## Not an FAQ

`QAPageSchema` and [`FAQSchema`](../faq/) look alike but mean different things:

| | `QAPageSchema` | `FAQSchema` |
| --- | --- | --- |
| Page | One question that users answer | A list of questions the publisher answers |
| Answers | Several, from users, with votes; one may be accepted | One per question, written by the publisher |
| Google | Q&A rich result for pages with at least one answer | Retired on 7 May 2026, no rich result anymore |

A page with several questions, or an FAQ list, is not eligible for the Q&A result; do not mark
it up as `QAPage`.

## Example

```astro
---
// src/pages/questions/center-a-div.astro
import Layout from '../../layouts/Layout.astro';
import { QAPageSchema } from '@casoon/astro-structured-data/components';
---
<Layout title="How do I center a div?">
  <QAPageSchema
    question={{
      name: 'How do I center a div?',
      text: 'I want to center a div horizontally and vertically in its parent.',
      author: { name: 'Ada', url: '/users/ada/' },
      datePublished: '2026-03-01T09:30:00+01:00',
      upvoteCount: 3,
      acceptedAnswer: {
        text: 'Make the parent a flex container and use justify-content and align-items.',
        author: 'Bob',
        datePublished: '2026-03-01T10:00:00+01:00',
        upvoteCount: 7,
        url: '/questions/center-a-div/#answer-1',
      },
      suggestedAnswer: [
        { text: 'Grid: display grid and place-items center.', upvoteCount: 2, url: '/questions/center-a-div/#answer-2' },
      ],
    }}
  />
</Layout>
```

## Output

```json
{
  "@context": "https://schema.org",
  "@type": "QAPage",
  "mainEntity": {
    "@type": "Question",
    "name": "How do I center a div?",
    "text": "I want to center a div horizontally and vertically in its parent.",
    "author": { "@type": "Person", "name": "Ada", "url": "https://example.com/users/ada/" },
    "datePublished": "2026-03-01T09:30:00+01:00",
    "upvoteCount": 3,
    "answerCount": 2,
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Make the parent a flex container and use justify-content and align-items.",
      "url": "https://example.com/questions/center-a-div/#answer-1",
      "author": { "@type": "Person", "name": "Bob" },
      "datePublished": "2026-03-01T10:00:00+01:00",
      "upvoteCount": 7
    },
    "suggestedAnswer": [
      {
        "@type": "Answer",
        "text": "Grid: display grid and place-items center.",
        "url": "https://example.com/questions/center-a-div/#answer-2",
        "upvoteCount": 2
      }
    ]
  }
}
```

## Props

| Prop | Type | Required | Default/fallback | Description |
| --- | --- | --- | --- | --- |
| `id` | `string` | No | – | Output as the `QAPage`'s `@id` |
| `question` | object, see below | Yes | – | The one question of the page |
| `meta` | `boolean` | No | `true` | `false` keeps this schema out of `generateMeta`: it never drives title, description or image. The JSON-LD is unchanged. See [Meta tags](../../guides/meta-tags/). |
| `changefreq`, `priority` | sitemap hints | No | – | See [Meta tags and sitemap hints](../../guides/meta-tags/) |

### question

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `name` | `string` | Yes | Short form of the question |
| `text` | `string` | No (recommended) | Full text of the question |
| `author` | `string` or `{ name, type?, url?, id? }` | No (recommended) | A name (output as `Person`) or an object |
| `datePublished`, `dateModified` | `string \| Date` | No (recommended) | ISO 8601; `dateModified` not before `datePublished` |
| `upvoteCount` | `number` (integer ≥ 0) | No (recommended) | Votes for the question |
| `answerCount` | `number` (integer ≥ 0) | No | Default: the number of `acceptedAnswer` and `suggestedAnswer` entries. Google counts answers plus comments as the replies |
| `commentCount` | `number` (integer ≥ 0) | No | Number of comments |
| `image` | URL, image object or an array of both | No | Inline images |
| `comment` | `Comment[]` | No | Comments on the question, as in [`DiscussionForumPostingSchema`](../discussion-forum/#comment) |
| `acceptedAnswer` | answer or an array | No | Answers that the asker, a moderator or voting accepted. Sorting by date does not count |
| `suggestedAnswer` | answer or an array | No | Answers that are not accepted |

An answer takes `text` (required, the full answer) and optionally `id`, `url` (strongly
recommended: the answer's own link), `author`, `datePublished`, `dateModified`, `upvoteCount`,
`image`, `commentCount` and `comment`. Use `comment`, not an answer, for remarks on the question
or on an answer. No other properties are allowed.

## Rules

Violations fail the build (see [Validation](../../guides/validation/)):

- `question` is exactly one question with a `name`; an answer needs `text`.
- An explicit `answerCount` is at least the number of answers given.
- `dateModified` must not be before `datePublished`; comments need `author`, `datePublished` and
  one of `text` or `image`.

Google shows the result only for a question with at least one answer, and lets users post
answers. A question without an answer is output with `answerCount: 0`; the component does not
block it.

A Q&A page never drives the page's meta tags.
