import { beforeEach, describe, expect, test, vi } from 'vitest';
import * as C from '../src/components/index.ts';
import { buildProduct } from '../src/builders/product.ts';
import { missingRecommended, productZodSchema, structuredDataOptionsSchema } from '../src/zod.ts';
import { render } from './helpers.ts';

const config = vi.hoisted(() => ({ current: {} as Record<string, any> }));
vi.mock('virtual:astro-structured-data/config', () => ({ getGlobalConfig: () => config.current }));

beforeEach(() => {
  config.current = { siteUrl: 'https://example.com', useGraph: false, generateMeta: false };
});

const first = async (component: any, props: Record<string, unknown>) => (await render(component, props)).scripts[0].data;

const rejects = (component: any, cases: Array<[string, Record<string, unknown>, RegExp]>) =>
  test.each(cases)('rejects %s', async (_label, props, message) => {
    await expect(render(component, props)).rejects.toThrow(message);
  });

describe('Product output stays byte-identical', () => {
  test('rating and reviews serialize to the pinned JSON', () => {
    const props = productZodSchema.parse({
      name: 'Gadget', description: 'A gadget', imageUrl: '/g.jpg', ratingValue: 4.5, reviewCount: 3,
      reviews: [
        { authorName: 'Ada', reviewBody: 'Good', ratingValue: 4, datePublished: '2026-01-02' },
        { authorName: 'Acme', authorType: 'Organization', reviewBody: 'Fine', ratingValue: 8, bestRating: 10 },
      ],
    });
    const built = buildProduct(props, { url: 'https://example.com/g/', config: structuredDataOptionsSchema.parse({}) });
    expect(JSON.stringify(built)).toBe(
      '{"@type":"Product","name":"Gadget","description":"A gadget","image":["/g.jpg"],' +
      '"aggregateRating":{"@type":"AggregateRating","ratingValue":4.5,"reviewCount":3},' +
      '"review":[' +
      '{"@type":"Review","author":{"@type":"Person","name":"Ada"},"datePublished":"2026-01-02","reviewBody":"Good","reviewRating":{"@type":"Rating","ratingValue":4,"bestRating":5}},' +
      '{"@type":"Review","author":{"@type":"Organization","name":"Acme"},"reviewBody":"Fine","reviewRating":{"@type":"Rating","ratingValue":8,"bestRating":10}}]}'
    );
  });
});

describe('DiscussionForumPostingSchema', () => {
  const post = { author: 'Ada', datePublished: '2026-03-01', text: 'Hello' };

  test('outputs the post with nested replies, statistics and completed dates', async () => {
    config.current.timeZone = 'Europe/Berlin';
    const data = await first(C.DiscussionForumPostingSchema, {
      id: '#post',
      headline: 'How do I start?',
      text: 'Hello forum',
      url: '/forum/start/',
      author: { name: 'Ada', url: '/u/ada/' },
      datePublished: '2026-03-01',
      dateModified: '2026-03-02T10:00:00+01:00',
      image: ['/img/a.jpg', { url: '/img/b.jpg', license: 'https://example.com/license/' }],
      isPartOf: { type: 'WebPage', name: 'Beginners', url: '/forum/beginners/' },
      commentCount: 2,
      interactionStatistic: [{ type: 'Like', count: 5 }, { type: 'Comment', count: 2 }],
      comment: [{
        id: '#c1', author: 'Bob', datePublished: '2026-03-01T12:00', text: 'Welcome', url: '/forum/start/#c1',
        interactionStatistic: [{ type: 'Like', count: 1 }],
        comment: [{ author: { name: 'Ada', type: 'Person' }, datePublished: '2026-03-01T13:00:00Z', text: 'Thanks', creativeWorkStatus: 'Deleted' }],
      }],
    });
    expect(data).toEqual({
      '@context': 'https://schema.org',
      '@type': 'DiscussionForumPosting',
      '@id': '#post',
      headline: 'How do I start?',
      text: 'Hello forum',
      image: ['https://example.com/img/a.jpg', {
        '@type': 'ImageObject', url: 'https://example.com/img/b.jpg', contentUrl: 'https://example.com/img/b.jpg', license: 'https://example.com/license/',
      }],
      url: 'https://example.com/forum/start/',
      author: { '@type': 'Person', name: 'Ada', url: 'https://example.com/u/ada/' },
      datePublished: '2026-03-01T00:00:00+01:00',
      dateModified: '2026-03-02T10:00:00+01:00',
      commentCount: 2,
      interactionStatistic: [
        { '@type': 'InteractionCounter', interactionType: 'https://schema.org/LikeAction', userInteractionCount: 5 },
        { '@type': 'InteractionCounter', interactionType: 'https://schema.org/CommentAction', userInteractionCount: 2 },
      ],
      isPartOf: { '@type': 'WebPage', name: 'Beginners', url: 'https://example.com/forum/beginners/' },
      comment: [{
        '@type': 'Comment', '@id': '#c1', text: 'Welcome', url: 'https://example.com/forum/start/#c1',
        author: { '@type': 'Person', name: 'Bob' },
        datePublished: '2026-03-01T12:00:00+01:00',
        interactionStatistic: [{ '@type': 'InteractionCounter', interactionType: 'https://schema.org/LikeAction', userInteractionCount: 1 }],
        comment: [{
          '@type': 'Comment', text: 'Thanks', author: { '@type': 'Person', name: 'Ada' },
          datePublished: '2026-03-01T13:00:00Z', creativeWorkStatus: 'Deleted',
        }],
      }],
    });
  });

  test('type SocialMediaPosting, image instead of text, organization author', async () => {
    const data = await first(C.DiscussionForumPostingSchema, {
      type: 'SocialMediaPosting', author: { name: 'Acme', type: 'Organization' }, datePublished: '2026-03-01T10:00:00Z', image: '/a.jpg',
    });
    expect(data).toMatchObject({ '@type': 'SocialMediaPosting', author: { '@type': 'Organization', name: 'Acme' }, image: 'https://example.com/a.jpg' });
    expect(data).not.toHaveProperty('text');
  });

  test('reports missing headline and url as recommended', async () => {
    const data = await first(C.DiscussionForumPostingSchema, post);
    expect(missingRecommended(data).sort()).toEqual(['headline', 'url']);
  });

  rejects(C.DiscussionForumPostingSchema, [
    ['no author', { datePublished: '2026-03-01', text: 'x' }, /author/],
    ['author without name', { ...post, author: { url: '/u/' } }, /author/],
    ['no datePublished', { author: 'Ada', text: 'x' }, /datePublished/],
    ['neither text nor image', { author: 'Ada', datePublished: '2026-03-01' }, /Needs "text" or "image"/],
    ['reply without text', { ...post, comment: [{ author: 'Bob', datePublished: '2026-03-01' }] }, /Needs "text" or "image"\s+→ at comment\[0\]\.text/],
    ['deep reply without date', { ...post, comment: [{ author: 'B', datePublished: '2026-03-01', text: 'a', comment: [{ author: 'C', text: 'b' }] }] }, /datePublished/],
    ['dateModified before datePublished', { ...post, dateModified: '2026-02-01' }, /Must not be before/],
    ['unknown interaction type', { ...post, interactionStatistic: [{ type: 'Love', count: 1 }] }, /interactionStatistic/],
    ['negative count', { ...post, interactionStatistic: [{ type: 'Like', count: -1 }] }, /interactionStatistic/],
    ['empty comment list', { ...post, comment: [] }, /comment/],
    ['isPartOf without id or url', { ...post, isPartOf: { name: 'x' } }, /Needs "id" or "url"/],
    ['unknown prop', { ...post, tags: ['a'] }, /tags/],
  ]);
});

describe('QAPageSchema', () => {
  const question = { name: 'How do I center a div?' };

  test('outputs the question with accepted and suggested answers; answerCount is counted', async () => {
    const data = await first(C.QAPageSchema, {
      id: '#qa',
      question: {
        name: 'How do I center a div?', text: 'Details here', author: { name: 'Ada', url: '/u/ada/' },
        datePublished: '2026-03-01T10:00:00Z', upvoteCount: 3,
        acceptedAnswer: { text: 'Use flexbox', author: 'Bob', datePublished: '2026-03-01T11:00:00Z', upvoteCount: 7, url: '/q/1/#a1' },
        suggestedAnswer: [{ text: 'Use grid', upvoteCount: 2, url: '/q/1/#a2' }, { text: 'Use margin auto' }],
        comment: [{ author: 'Cy', datePublished: '2026-03-01T10:30:00Z', text: 'Which browser?' }],
      },
    });
    expect(data).toEqual({
      '@context': 'https://schema.org',
      '@type': 'QAPage',
      '@id': '#qa',
      mainEntity: {
        '@type': 'Question',
        name: 'How do I center a div?',
        text: 'Details here',
        author: { '@type': 'Person', name: 'Ada', url: 'https://example.com/u/ada/' },
        datePublished: '2026-03-01T10:00:00Z',
        comment: [{ '@type': 'Comment', text: 'Which browser?', author: { '@type': 'Person', name: 'Cy' }, datePublished: '2026-03-01T10:30:00Z' }],
        upvoteCount: 3,
        answerCount: 3,
        acceptedAnswer: {
          '@type': 'Answer', text: 'Use flexbox', url: 'https://example.com/q/1/#a1', author: { '@type': 'Person', name: 'Bob' },
          datePublished: '2026-03-01T11:00:00Z', upvoteCount: 7,
        },
        suggestedAnswer: [
          { '@type': 'Answer', text: 'Use grid', url: 'https://example.com/q/1/#a2', upvoteCount: 2 },
          { '@type': 'Answer', text: 'Use margin auto' },
        ],
      },
    });
  });

  test('a question without answers has answerCount 0; an explicit answerCount wins', async () => {
    expect((await first(C.QAPageSchema, { question })).mainEntity.answerCount).toBe(0);
    const data = await first(C.QAPageSchema, { question: { ...question, answerCount: 5, suggestedAnswer: { text: 'x' } } });
    expect(data.mainEntity.answerCount).toBe(5);
    expect(data.mainEntity.suggestedAnswer).toEqual({ '@type': 'Answer', text: 'x' });
  });

  rejects(C.QAPageSchema, [
    ['no question', {}, /question/],
    ['question without name', { question: { text: 'x' } }, /name/],
    ['answer without text', { question: { ...question, acceptedAnswer: { url: '/a/' } } }, /acceptedAnswer/],
    ['answerCount below the answers given', { question: { ...question, answerCount: 1, suggestedAnswer: [{ text: 'a' }, { text: 'b' }] } }, /at least 2/i],
    ['negative upvoteCount', { question: { ...question, upvoteCount: -1 } }, /upvoteCount/],
    ['comment without text', { question: { ...question, comment: [{ author: 'A', datePublished: '2026-03-01' }] } }, /Needs "text" or "image"/],
    ['comment on an answer without text', { question: { ...question, acceptedAnswer: { text: 'a', comment: [{ author: 'A', datePublished: '2026-03-01' }] } } }, /Needs "text" or "image"/],
    ['dateModified before datePublished', { question: { ...question, datePublished: '2026-03-02', dateModified: '2026-03-01' } }, /Must not be before/],
    ['several questions', { question: [question, question] }, /question/],
  ]);
});

describe('CourseSchema', () => {
  test('standalone: provider as reference, reviews and rating', async () => {
    const data = await first(C.CourseSchema, {
      id: '#course', name: 'Intro to Rust', description: 'Learn Rust.', url: '/courses/rust/', inLanguage: 'en',
      provider: { id: 'https://example.com/#org' },
      ratingValue: 4.5, reviewCount: 10,
      reviews: [{ authorName: 'Ada', reviewBody: 'Great', ratingValue: 5 }],
    });
    expect(data).toEqual({
      '@context': 'https://schema.org', '@type': 'Course', '@id': '#course',
      name: 'Intro to Rust', description: 'Learn Rust.', url: 'https://example.com/courses/rust/',
      provider: { '@type': 'Organization', '@id': 'https://example.com/#org' }, inLanguage: 'en',
      aggregateRating: { '@type': 'AggregateRating', ratingValue: 4.5, reviewCount: 10 },
      review: [{ '@type': 'Review', author: { '@type': 'Person', name: 'Ada' }, reviewBody: 'Great', reviewRating: { '@type': 'Rating', ratingValue: 5, bestRating: 5 } }],
    });
  });

  test('provider name and url, type override', async () => {
    const data = await first(C.CourseSchema, { name: 'N', description: 'D', provider: { type: 'CollegeOrUniversity', name: 'Uni', url: 'https://uni.example/' } });
    expect(data.provider).toEqual({ '@type': 'CollegeOrUniversity', name: 'Uni', url: 'https://uni.example/' });
  });

  test('missing provider is reported as recommended', async () => {
    expect(missingRecommended(await first(C.CourseSchema, { name: 'N', description: 'D' }))).toEqual(['provider']);
  });

  test('Google carousel shape: ItemList of Course items with position and item url', async () => {
    const courses = ['rust', 'astro', 'zod'].map((slug) => ({
      '@type': 'Course',
      url: `/courses/${slug}/`,
      name: `Course ${slug}`,
      description: `About ${slug}`,
      provider: { '@type': 'Organization', name: 'Example Academy', sameAs: 'https://example.com' },
    }));
    const data = await first(C.ItemListSchema, { items: courses.map((item) => ({ item })) });
    expect(data.numberOfItems).toBe(3);
    expect(data.itemListElement).toEqual(courses.map((course, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: { ...course, url: `https://example.com${course.url}` },
    })));
  });

  test('a list with another embedded type next to Course is rejected', async () => {
    await expect(render(C.ItemListSchema, { items: [{ item: { '@type': 'Course', name: 'a' } }, { item: { '@type': 'Event', name: 'b' } }] })).rejects.toThrow(/same @type/);
  });

  rejects(C.CourseSchema, [
    ['no description', { name: 'N' }, /description/],
    ['no name', { description: 'D' }, /name/],
    ['provider without id or url', { name: 'N', description: 'D', provider: { name: 'x' } }, /Needs "id" or "url"/],
    ['ratingValue without reviewCount', { name: 'N', description: 'D', ratingValue: 4 }, /reviewCount/],
  ]);
});

describe('EmployerAggregateRatingSchema', () => {
  test('outputs the rating of an organization', async () => {
    const data = await first(C.EmployerAggregateRatingSchema, {
      id: '#rating',
      itemReviewed: { name: 'Acme', url: 'https://acme.example/' },
      ratingValue: 4.2, ratingCount: 120, reviewCount: 80, bestRating: 5, worstRating: 1,
    });
    expect(data).toEqual({
      '@context': 'https://schema.org', '@type': 'EmployerAggregateRating', '@id': '#rating',
      itemReviewed: { '@type': 'Organization', name: 'Acme', url: 'https://acme.example/' },
      ratingValue: 4.2, ratingCount: 120, reviewCount: 80, bestRating: 5, worstRating: 1,
    });
  });

  test('either count is enough; itemReviewed can link by id and take a type', async () => {
    const data = await first(C.EmployerAggregateRatingSchema, { itemReviewed: { type: 'Corporation', name: 'Acme', id: '#acme' }, ratingValue: 4, reviewCount: 3 });
    expect(data).toMatchObject({ itemReviewed: { '@type': 'Corporation', '@id': '#acme', name: 'Acme' }, reviewCount: 3 });
    expect(data).not.toHaveProperty('ratingCount');
  });

  const rated = { itemReviewed: { name: 'Acme' }, ratingValue: 4, ratingCount: 3 };
  rejects(C.EmployerAggregateRatingSchema, [
    ['no itemReviewed', { ratingValue: 4, ratingCount: 3 }, /itemReviewed/],
    ['itemReviewed without name', { ...rated, itemReviewed: { url: '/x/' } }, /name/],
    ['no counts', { itemReviewed: { name: 'Acme' }, ratingValue: 4 }, /ratingCount/],
    ['ratingValue above the default bestRating', { ...rated, ratingValue: 5.5 }, /must not exceed bestRating/],
    ['ratingValue above bestRating', { ...rated, ratingValue: 11, bestRating: 10 }, /must not exceed bestRating/],
    ['ratingValue below worstRating', { ...rated, ratingValue: 1, worstRating: 2 }, /below worstRating/],
    ['worstRating not below bestRating', { ...rated, worstRating: 5 }, /worstRating must be below/],
    ['zero count', { ...rated, ratingCount: 0 }, /ratingCount/],
  ]);
});

describe('ReviewSchema', () => {
  test('outputs a review of an item', async () => {
    const data = await first(C.ReviewSchema, {
      id: '#review',
      itemReviewed: { type: 'Product', name: 'Gadget', url: '/gadget/' },
      authorName: 'Ada', reviewBody: 'Works', ratingValue: 8, bestRating: 10, worstRating: 1, datePublished: '2026-02-01T09:00:00Z',
    });
    expect(data).toEqual({
      '@context': 'https://schema.org', '@type': 'Review', '@id': '#review',
      itemReviewed: { '@type': 'Product', name: 'Gadget', url: 'https://example.com/gadget/' },
      author: { '@type': 'Person', name: 'Ada' },
      datePublished: '2026-02-01T09:00:00Z',
      reviewBody: 'Works',
      reviewRating: { '@type': 'Rating', ratingValue: 8, bestRating: 10, worstRating: 1 },
    });
  });

  const review = { itemReviewed: { type: 'Course', name: 'C' }, authorName: 'Ada', reviewBody: 'x', ratingValue: 4 };
  rejects(C.ReviewSchema, [
    ['unsupported itemReviewed type', { ...review, itemReviewed: { type: 'Person', name: 'x' } }, /itemReviewed/],
    ['itemReviewed without name', { ...review, itemReviewed: { type: 'Course' } }, /name/],
    ['no author', { ...review, authorName: undefined }, /authorName/],
    ['rating above scale', { ...review, ratingValue: 6 }, /must not exceed bestRating/],
  ]);
});

describe('reviews in other components', () => {
  const reviews = [{ authorName: 'Ada', reviewBody: 'Good', ratingValue: 4, datePublished: '2026-01-01T10:00:00Z' }];
  const output = [{
    '@type': 'Review', author: { '@type': 'Person', name: 'Ada' }, datePublished: '2026-01-01T10:00:00Z', reviewBody: 'Good',
    reviewRating: { '@type': 'Rating', ratingValue: 4, bestRating: 5 },
  }];
  const aggregate = { '@type': 'AggregateRating', ratingValue: 4.4, reviewCount: 12 };

  test.each([
    ['LocalBusinessSchema', C.LocalBusinessSchema, { name: 'Shop' }],
    ['OrganizationSchema', C.OrganizationSchema, { name: 'Acme' }],
    ['EventSchema', C.EventSchema, { name: 'Gig', startDate: '2026-05-01T20:00:00Z', locationName: 'Hall', locationAddress: { streetAddress: 'S 1', addressLocality: 'Berlin', postalCode: '1', addressCountry: 'DE' } }],
    ['SoftwareAppSchema', C.SoftwareAppSchema, { name: 'App' }],
    ['CreativeWorkSchema', C.CreativeWorkSchema, { name: 'Series', type: 'CreativeWorkSeries' }],
    ['CourseSchema', C.CourseSchema, { name: 'C', description: 'D' }],
  ])('%s takes reviews, ratingValue and reviewCount', async (_name, component, base) => {
    const data = await first(component, { ...base, ratingValue: 4.4, reviewCount: 12, reviews });
    expect(data.aggregateRating).toEqual(aggregate);
    expect(data.review).toEqual(output);
    expect(await first(component, base)).not.toHaveProperty('review');
  });

  test('RecipeSchema takes reviews and keeps its string rating', async () => {
    const recipe = {
      name: 'R', description: 'D', imageUrl: '/r.jpg', authorName: 'Ada', ingredients: ['a'], instructions: ['b'],
      ratingValue: 4, reviewCount: 2,
    };
    const data = await first(C.RecipeSchema, { ...recipe, reviews });
    expect(data.aggregateRating).toEqual({ '@type': 'AggregateRating', ratingValue: '4', reviewCount: '2' });
    expect(data.review).toEqual(output);
  });

  test('a rating without count still fails on Organization, CreativeWork and Course', async () => {
    await expect(render(C.OrganizationSchema, { name: 'A', ratingValue: 4 })).rejects.toThrow(/reviewCount/);
    await expect(render(C.CreativeWorkSchema, { name: 'A', reviewCount: 4 })).rejects.toThrow(/ratingValue/);
    await expect(render(C.CourseSchema, { name: 'A', description: 'D', ratingValue: 4 })).rejects.toThrow(/reviewCount/);
  });

  test('invalid reviews are rejected like on Product', async () => {
    await expect(render(C.OrganizationSchema, { name: 'A', reviews: [{ ...reviews[0], ratingValue: 6 }] })).rejects.toThrow(/must not exceed bestRating/);
    await expect(render(C.OrganizationSchema, { name: 'A', reviews: [] })).rejects.toThrow(/reviews/);
    await expect(render(C.OrganizationSchema, { name: 'A', reviews: [{ authorName: 'A', ratingValue: 3 }] })).rejects.toThrow(/reviewBody/);
  });

  test('worstRating on a review is output on the Product too', async () => {
    const data = await first(C.ProductSchema, {
      name: 'P', description: 'D', imageUrl: '/p.jpg', reviews: [{ ...reviews[0], bestRating: 10, worstRating: 2 }],
    });
    expect(data.review[0].reviewRating).toEqual({ '@type': 'Rating', ratingValue: 4, bestRating: 10, worstRating: 2 });
  });
});
