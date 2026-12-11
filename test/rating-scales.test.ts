import { beforeEach, describe, expect, test, vi } from 'vitest';
import * as C from '../src/components/index.ts';
import { buildProduct } from '../src/builders/product.ts';
import { productZodSchema, structuredDataOptionsSchema, validateRecommended } from '../src/zod.ts';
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

const product = { name: 'P', description: 'D', imageUrl: '/p.jpg' };
const recipe = { name: 'R', description: 'D', imageUrl: '/r.jpg', authorName: 'Ada', ingredients: ['a'], instructions: ['b'] };
const review = { authorName: 'Ada', reviewBody: 'Good', ratingValue: 4 };

const components: Array<[string, any, Record<string, unknown>]> = [
  ['ProductSchema', C.ProductSchema, product],
  ['LocalBusinessSchema', C.LocalBusinessSchema, { name: 'Shop' }],
  ['SoftwareAppSchema', C.SoftwareAppSchema, { name: 'App', description: 'D', url: 'https://a.example.org', operatingSystem: 'Web', applicationCategory: 'DeveloperApplication' }],
  ['OrganizationSchema', C.OrganizationSchema, { name: 'Org' }],
  ['CreativeWorkSchema', C.CreativeWorkSchema, { name: 'Work' }],
  ['CourseSchema', C.CourseSchema, { name: 'Course', description: 'D' }],
  ['EventSchema', C.EventSchema, { name: 'E', startDate: '2026-12-01', locationName: 'Hall', locationAddress: { streetAddress: 'S 1', addressLocality: 'Berlin', postalCode: '10115', addressCountry: 'DE' } }],
];

describe('aggregate rating scale and ratingCount', () => {
  test.each(components)('%s outputs ratingCount, bestRating and worstRating', async (_name, component, base) => {
    const data = await first(component, { ...base, ratingValue: 8, ratingCount: 20, bestRating: 10, worstRating: 1 });
    expect(data.aggregateRating).toEqual({ '@type': 'AggregateRating', ratingValue: 8, ratingCount: 20, bestRating: 10, worstRating: 1 });
  });

  test.each(components)('%s outputs reviewCount and ratingCount side by side', async (_name, component, base) => {
    const data = await first(component, { ...base, ratingValue: 4, reviewCount: 3, ratingCount: 5 });
    expect(data.aggregateRating).toEqual({ '@type': 'AggregateRating', ratingValue: 4, ratingCount: 5, reviewCount: 3 });
  });

  test.each(components)('%s outputs a percentage or fraction as text', async (_name, component, base) => {
    expect((await first(component, { ...base, ratingValue: '60%', ratingCount: 4 })).aggregateRating.ratingValue).toBe('60%');
    expect((await first(component, { ...base, ratingValue: '6 / 10', reviewCount: 4 })).aggregateRating.ratingValue).toBe('6 / 10');
  });

  test('LocalBusiness takes the whole rating group from defaultLocalBusiness', async () => {
    config.current.defaultLocalBusiness = { name: 'Shop', ratingValue: 9, ratingCount: 12, bestRating: 10 };
    const data = await first(C.LocalBusinessSchema, {});
    expect(data.aggregateRating).toEqual({ '@type': 'AggregateRating', ratingValue: 9, ratingCount: 12, bestRating: 10 });
  });

  test('RecipeSchema keeps its string output for the new props', async () => {
    const data = await first(C.RecipeSchema, { ...recipe, ratingValue: 8, ratingCount: 20, bestRating: 10, worstRating: 1 });
    expect(data.aggregateRating).toEqual({ '@type': 'AggregateRating', ratingValue: '8', ratingCount: '20', bestRating: '10', worstRating: '1' });
    expect((await first(C.RecipeSchema, { ...recipe, ratingValue: '60%', reviewCount: 2 })).aggregateRating.ratingValue).toBe('60%');
  });

  test('buildProduct outputs the scale and ratingCount', () => {
    const props = productZodSchema.parse({ ...product, ratingValue: 8, ratingCount: 20, bestRating: 10 });
    const config = structuredDataOptionsSchema.parse({});
    expect(buildProduct(props, { url: 'https://example.com/p/', config }).aggregateRating).toEqual({ '@type': 'AggregateRating', ratingValue: 8, ratingCount: 20, bestRating: 10 });
  });

  test('without the new props the output is unchanged', async () => {
    const data = await first(C.ProductSchema, { ...product, ratingValue: 4.5, reviewCount: 3 });
    expect(JSON.stringify(data.aggregateRating)).toBe('{"@type":"AggregateRating","ratingValue":4.5,"reviewCount":3}');
  });

  test('a rating of 0 stays valid without worstRating', async () => {
    expect((await first(C.ProductSchema, { ...product, ratingValue: 0, ratingCount: 1 })).aggregateRating.ratingValue).toBe(0);
  });

  test('ratingCount alone covers the recommended aggregateRating', () => {
    expect(validateRecommended('Product', { ratingCount: 3 }).map((w) => w.field)).not.toEqual(expect.arrayContaining(['ratingValue']));
    expect(validateRecommended('Product', {}).map((w) => w.field)).toEqual(expect.arrayContaining(['ratingValue', 'reviewCount']));
  });

  describe.each(components)('%s', (_name, component, base) => {
    rejects(component, [
      ['ratingValue without a count', { ...base, ratingValue: 4 }, /Required when "ratingValue" is set \("ratingCount" works as well\)[\s\S]*at reviewCount/],
      ['ratingCount without ratingValue', { ...base, ratingCount: 4 }, /Required when "ratingCount" is set[\s\S]*at ratingValue/],
      ['both counts without ratingValue', { ...base, ratingCount: 4, reviewCount: 4 }, /Required when "reviewCount", "ratingCount" is set/],
      ['ratingValue above the default bestRating', { ...base, ratingValue: 6, ratingCount: 1 }, /must not exceed bestRating \(default 5\)/],
      ['ratingValue above bestRating', { ...base, ratingValue: 11, ratingCount: 1, bestRating: 10 }, /must not exceed bestRating/],
      ['ratingValue below worstRating', { ...base, ratingValue: 1, ratingCount: 1, worstRating: 2 }, /must not be below worstRating/],
      ['worstRating not below bestRating', { ...base, ratingValue: 5, ratingCount: 1, worstRating: 5 }, /worstRating must be below bestRating/],
      ['bestRating without ratingValue', { ...base, bestRating: 10 }, /Only allowed together with "ratingValue"[\s\S]*at bestRating/],
      ['worstRating without ratingValue', { ...base, worstRating: 1 }, /Only allowed together with "ratingValue"[\s\S]*at worstRating/],
      ['non-positive bestRating', { ...base, ratingValue: 0, ratingCount: 1, bestRating: 0 }, /bestRating/],
      ['zero ratingCount', { ...base, ratingValue: 4, ratingCount: 0 }, /ratingCount/],
      ['percentage above 100', { ...base, ratingValue: '120%', ratingCount: 1 }, /percentage ratingValue must not exceed 100%/],
      ['fraction above its denominator', { ...base, ratingValue: '11/10', ratingCount: 1 }, /fraction ratingValue needs a positive denominator and must not exceed it/],
      ['fraction with zero denominator', { ...base, ratingValue: '0/0', ratingCount: 1 }, /positive denominator/],
      ['text that is no percentage or fraction', { ...base, ratingValue: 'great', ratingCount: 1 }, /Must be a percentage like "60%" or a fraction like "6\/10"/],
      ['a negative number as text', { ...base, ratingValue: '-3', ratingCount: 1 }, /Must be a percentage like/],
      ['a boolean', { ...base, ratingValue: true, ratingCount: 1 }, /Must be a number from 0, a percentage like "60%" or a fraction like "6\/10"/],
      ['a percentage with bestRating', { ...base, ratingValue: '60%', ratingCount: 1, bestRating: 100 }, /Not allowed with a percentage or fraction ratingValue[\s\S]*at bestRating/],
      ['a fraction with worstRating', { ...base, ratingValue: '6/10', ratingCount: 1, worstRating: 1 }, /Not allowed with a percentage or fraction ratingValue[\s\S]*at worstRating/],
    ]);
  });
});

describe('review ratings', () => {
  test('a percentage or fraction is output without the default bestRating', async () => {
    const data = await first(C.ProductSchema, { ...product, reviews: [{ ...review, ratingValue: '60%' }, { ...review, ratingValue: '6 / 10' }] });
    expect(data.review.map((r: any) => r.reviewRating)).toEqual([
      { '@type': 'Rating', ratingValue: '60%' },
      { '@type': 'Rating', ratingValue: '6 / 10' },
    ]);
  });

  test('ReviewSchema takes a fraction', async () => {
    const data = await first(C.ReviewSchema, { itemReviewed: { type: 'Course', name: 'C' }, ...review, ratingValue: '6/10' });
    expect(data.reviewRating).toEqual({ '@type': 'Rating', ratingValue: '6/10' });
  });

  rejects(C.ProductSchema, [
    ['review percentage above 100', { ...product, reviews: [{ ...review, ratingValue: '101%' }] }, /percentage ratingValue must not exceed 100%/],
    ['review fraction with bestRating', { ...product, reviews: [{ ...review, ratingValue: '6/10', bestRating: 10 }] }, /Not allowed with a percentage or fraction/],
    ['review text rating', { ...product, reviews: [{ ...review, ratingValue: 'good' }] }, /Must be a percentage like/],
    ['review rating above the scale', { ...product, reviews: [{ ...review, ratingValue: 6 }] }, /must not exceed bestRating/],
  ]);
});

describe('review author name length', () => {
  const name99 = 'a'.repeat(99);
  const name100 = 'a'.repeat(100);
  const message = /Review author name must be shorter than 100 characters/;

  test('99 characters are accepted', async () => {
    const data = await first(C.ProductSchema, { ...product, reviews: [{ ...review, authorName: name99 }] });
    expect(data.review[0].author.name).toBe(name99);
  });

  test.each(components)('%s rejects 100 characters in reviews', async (_name, component, base) => {
    await expect(render(component, { ...base, reviews: [{ ...review, authorName: name100 }] })).rejects.toThrow(message);
  });

  test('RecipeSchema rejects 100 characters in reviews', async () => {
    await expect(render(C.RecipeSchema, { ...recipe, reviews: [{ ...review, authorName: name100 }] })).rejects.toThrow(message);
  });

  test('ReviewSchema rejects 100 characters in authorName and accepts 99', async () => {
    const base = { itemReviewed: { type: 'Course', name: 'C' }, ...review };
    await expect(render(C.ReviewSchema, { ...base, authorName: name100 })).rejects.toThrow(message);
    expect((await first(C.ReviewSchema, { ...base, authorName: name99 })).author.name).toBe(name99);
  });
});
