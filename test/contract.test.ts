import { beforeEach, expect, test, vi } from 'vitest';
import * as C from '../src/components/index.ts';
import { webChecks } from '../src/utils/web-checks.ts';
import { render } from './helpers.ts';

// Contract with web-checks for the components with their own test files (the others are in
// components.test.ts): the example output passes without a missing required property.

const config = vi.hoisted(() => ({ current: {} as Record<string, any> }));
vi.mock('virtual:astro-structured-data/config', () => ({ getGlobalConfig: () => config.current }));

beforeEach(() => {
  config.current = { siteUrl: 'https://example.com', useGraph: false, generateMeta: false };
});

const examples: Array<[string, any, Record<string, unknown>]> = [
  ['ImageSchema', C.ImageSchema, {
    id: '#img', contentUrl: '/photos/harbour.jpg', creator: { name: 'Ada', url: 'https://example.com/ada/' },
    creditText: 'Ada / Example', copyrightNotice: '© 2026 Ada', license: 'https://example.com/license/',
    acquireLicensePage: 'https://example.com/buy/',
  }],
  ['ArticleSchema (paywalled)', C.ArticleSchema, {
    title: 'T', description: 'D', datePublished: '2026-01-01', authorName: 'Ada', isAccessibleForFree: false, paywalledSelector: '.p',
  }],
  ['DiscussionForumPostingSchema', C.DiscussionForumPostingSchema, {
    headline: 'How do I start?', text: 'Hello forum', url: '/forum/start/', author: { name: 'Ada', url: '/u/ada/' },
    datePublished: '2026-03-01T10:00:00+01:00', commentCount: 1,
    comment: [{ author: 'Bob', datePublished: '2026-03-01T12:00:00+01:00', text: 'Welcome' }],
  }],
  ['QAPageSchema', C.QAPageSchema, {
    question: {
      name: 'How do I center a div?', text: 'Details here', author: { name: 'Ada', url: '/u/ada/' },
      datePublished: '2026-03-01T10:00:00Z', upvoteCount: 3,
      acceptedAnswer: { text: 'Use flexbox', author: 'Bob', datePublished: '2026-03-01T11:00:00Z', upvoteCount: 7, url: '/q/1/#a1' },
    },
  }],
  ['CourseSchema', C.CourseSchema, {
    name: 'Intro to Rust', description: 'Learn Rust.', url: '/courses/rust/', inLanguage: 'en',
    provider: { type: 'CollegeOrUniversity', name: 'Uni', url: 'https://uni.example/' },
  }],
  ['EmployerAggregateRatingSchema', C.EmployerAggregateRatingSchema, {
    itemReviewed: { name: 'Acme', url: 'https://acme.example/' }, ratingValue: 4.2, ratingCount: 120, reviewCount: 80,
  }],
  ['ReviewSchema', C.ReviewSchema, {
    itemReviewed: { type: 'Product', name: 'Gadget', url: '/gadget/' },
    authorName: 'Ada', reviewBody: 'Works', ratingValue: 8, bestRating: 10, worstRating: 1, datePublished: '2026-02-01T09:00:00Z',
  }],
];

test.each(examples)('%s: no missing required properties', async (_name, component, props) => {
  const { scripts } = await render(component, props);
  expect(scripts.length).toBeGreaterThan(0);
  const page = webChecks().assess(scripts.map(({ data }) => JSON.stringify(data)));
  const missing = page.blocks.flatMap((block) => block.nodes).flatMap((node) => node.assessments)
    .filter((assessment) => assessment.missing_required?.length)
    .map((assessment) => `${assessment.schema_type}/${assessment.feature}: ${assessment.missing_required!.join(', ')}`);
  expect(missing).toEqual([]);
});
