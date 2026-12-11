import { beforeEach, describe, expect, test, vi } from 'vitest';
import * as C from '../src/components/index.ts';
import { retiredFeatureNote } from '../src/toolbar/checks.ts';
import { webChecks } from '../src/utils/web-checks.ts';
import { generateMetaTags } from '../src/utils/meta.ts';
import { missingRecommended } from '../src/zod.ts';
import { render } from './helpers.ts';

const config = vi.hoisted(() => ({ current: {} as Record<string, any> }));
vi.mock('virtual:astro-structured-data/config', () => ({ getGlobalConfig: () => config.current }));

beforeEach(() => {
  config.current = { siteUrl: 'https://example.com', useGraph: false, generateMeta: false };
});

const first = async (component: any, props: Record<string, unknown>) => (await render(component, props)).scripts[0].data;
const article = { title: 'T', description: 'D', datePublished: '2026-01-01', authorName: 'Ada' };

describe('ImageSchema', () => {
  test('outputs the license metadata', async () => {
    const data = await first(C.ImageSchema, {
      id: '#img',
      contentUrl: '/photos/harbour.jpg',
      creator: { name: 'Ada', url: 'https://example.com/ada/' },
      creditText: 'Ada / Example',
      copyrightNotice: '© 2026 Ada',
      license: 'https://example.com/license/',
      acquireLicensePage: 'https://example.com/buy/',
    });
    expect(data).toEqual({
      '@context': 'https://schema.org',
      '@type': 'ImageObject',
      '@id': '#img',
      url: 'https://example.com/photos/harbour.jpg',
      contentUrl: 'https://example.com/photos/harbour.jpg',
      license: 'https://example.com/license/',
      acquireLicensePage: 'https://example.com/buy/',
      creditText: 'Ada / Example',
      creator: { '@type': 'Person', name: 'Ada', url: 'https://example.com/ada/' },
      copyrightNotice: '© 2026 Ada',
    });
  });

  test('creator can be an organization or a list; details are passed on', async () => {
    const data = await first(C.ImageSchema, {
      contentUrl: 'https://example.com/a.jpg',
      width: 800, height: 600, format: 'image/jpeg', caption: 'A', name: 'Harbour',
      creator: [{ type: 'Organization', name: 'Org', id: '#org' }, { name: 'Ada' }],
    });
    expect(data).toMatchObject({
      width: 800, height: 600, encodingFormat: 'image/jpeg', caption: 'A', name: 'Harbour',
      creator: [{ '@type': 'Organization', name: 'Org', '@id': '#org' }, { '@type': 'Person', name: 'Ada' }],
    });
  });

  const invalid: Array<[string, Record<string, unknown>, RegExp]> = [
    ['no contentUrl', { creditText: 'x' }, /contentUrl/],
    ['only contentUrl', { contentUrl: '/a.jpg' }, /at least one of/],
    ['only acquireLicensePage', { contentUrl: '/a.jpg', acquireLicensePage: 'https://example.com/buy/' }, /at least one of/],
    ['relative license', { contentUrl: '/a.jpg', license: '/license/' }, /license/],
    ['unknown creator type', { contentUrl: '/a.jpg', creator: { type: 'Thing', name: 'x' } }, /creator/],
    ['creator without name', { contentUrl: '/a.jpg', creator: { url: '/x/' } }, /creator/],
    ['non-image format', { contentUrl: '/a.jpg', creditText: 'x', format: 'text/html' }, /format/],
  ];
  test.each(invalid)('rejects %s', async (_label, props, message) => {
    await expect(render(C.ImageSchema, props)).rejects.toThrow(message);
  });
});

describe('image metadata in other components', () => {
  const image = {
    url: '/img/a.jpg', width: 1200, height: 800, format: 'image/jpeg', caption: 'Alt',
    creditText: 'Ada', license: 'https://example.com/license/', creator: { name: 'Ada' },
  };
  const output = {
    '@type': 'ImageObject', url: 'https://example.com/img/a.jpg', contentUrl: 'https://example.com/img/a.jpg',
    width: 1200, height: 800, encodingFormat: 'image/jpeg', caption: 'Alt', creditText: 'Ada',
    license: 'https://example.com/license/', creator: { '@type': 'Person', name: 'Ada' },
  };

  test('ArticleSchema imageUrl: object, and a list mixing URLs and objects', async () => {
    expect((await first(C.ArticleSchema, { ...article, imageUrl: image })).image).toEqual(output);
    expect((await first(C.ArticleSchema, { ...article, imageUrl: ['/b.jpg', image] })).image)
      .toEqual(['https://example.com/b.jpg', output]);
  });

  test('a plain image object has no contentUrl; string props still work', async () => {
    const data = await first(C.ArticleSchema, { ...article, imageUrl: { url: '/a.jpg', width: 10 } });
    expect(data.image).toEqual({ '@type': 'ImageObject', url: 'https://example.com/a.jpg', width: 10 });
    const legacy = await first(C.ArticleSchema, { ...article, imageUrl: '/a.jpg', imageWidth: 10 });
    expect(legacy.image).toEqual({ '@type': 'ImageObject', url: 'https://example.com/a.jpg', width: 10 });
  });

  test('WebPageSchema image and CollectionPageSchema primaryImageOfPage', async () => {
    expect((await first(C.WebPageSchema, { title: 'P', image })).image).toEqual(output);
    expect((await first(C.WebPageSchema, { title: 'P', schemaType: 'CollectionPage', primaryImageOfPage: image })).primaryImageOfPage).toEqual(output);
    const collection = await first(C.CollectionPageSchema, {
      name: 'C', description: 'D', products: [{ name: 'P', url: '/p/' }], primaryImageOfPage: image,
    });
    expect(collection.primaryImageOfPage).toEqual(output);
  });

  test('meta tags still find the image URL', () => {
    const tags = generateMetaTags({ '@type': 'WebPage', name: 'P', image: output }, { siteUrl: 'https://example.com', pathname: '/' } as any);
    expect(JSON.stringify(tags)).toContain('https://example.com/img/a.jpg');
  });

  const invalid: Array<[string, any, Record<string, unknown>, RegExp]> = [
    ['acquireLicensePage alone (Article)', C.ArticleSchema, { ...article, imageUrl: { url: '/a.jpg', acquireLicensePage: 'https://example.com/buy/' } }, /at least one of/],
    ['acquireLicensePage alone (list entry)', C.ArticleSchema, { ...article, imageUrl: [{ url: '/a.jpg', acquireLicensePage: 'https://example.com/buy/' }] }, /at least one of/],
    ['details beside an image object (Article)', C.ArticleSchema, { ...article, imageUrl: image, imageWidth: 10 }, /imageWidth/],
    ['details beside an image object (WebPage)', C.WebPageSchema, { title: 'P', image, imageCaption: 'x' }, /imageCaption/],
    ['unknown key in the image object', C.WebPageSchema, { title: 'P', image: { url: '/a.jpg', credit: 'x' } }, /credit/],
    ['acquireLicensePage alone (CollectionPage)', C.CollectionPageSchema, { name: 'C', description: 'D', products: [{ name: 'P', url: '/p/' }], primaryImageOfPage: { url: '/a.jpg', acquireLicensePage: 'https://example.com/buy/' } }, /at least one of/],
  ];
  test.each(invalid)('rejects %s', async (_label, component, props, message) => {
    await expect(render(component, props)).rejects.toThrow(message);
  });
});

describe('paywalledSelector', () => {
  test('ArticleSchema: one selector stays an object, several become an array', async () => {
    const one = await first(C.ArticleSchema, { ...article, isAccessibleForFree: false, paywalledSelector: '.paywall' });
    expect(one.isAccessibleForFree).toBe(false);
    expect(one.hasPart).toEqual({ '@type': 'WebPageElement', isAccessibleForFree: false, cssSelector: '.paywall' });
    const many = await first(C.ArticleSchema, { ...article, isAccessibleForFree: false, paywalledSelector: ['.a', '#b'] });
    expect(many.hasPart).toEqual([
      { '@type': 'WebPageElement', isAccessibleForFree: false, cssSelector: '.a' },
      { '@type': 'WebPageElement', isAccessibleForFree: false, cssSelector: '#b' },
    ]);
  });

  test('merges with hasPart references on the same node', async () => {
    const element = { '@type': 'WebPageElement', isAccessibleForFree: false, cssSelector: '.paywall' };
    const articleData = await first(C.ArticleSchema, {
      ...article, isAccessibleForFree: false, paywalledSelector: '.paywall', hasPart: [{ id: '#part-1' }],
    });
    expect(articleData.hasPart).toEqual([{ '@type': 'BlogPosting', '@id': '#part-1' }, element]);
    const page = await first(C.WebPageSchema, {
      title: 'P', isAccessibleForFree: false, paywalledSelector: '.paywall', hasPart: [{ id: '#part-1' }],
    });
    expect(page.hasPart).toEqual([{ '@type': 'WebPage', '@id': '#part-1' }, element]);
  });

  test('WebPageSchema output; without a selector hasPart stays as before', async () => {
    const page = await first(C.WebPageSchema, { title: 'P', isAccessibleForFree: false, paywalledSelector: ['.a'] });
    expect(page.hasPart).toEqual({ '@type': 'WebPageElement', isAccessibleForFree: false, cssSelector: '.a' });
    const refs = await first(C.WebPageSchema, { title: 'P', hasPart: [{ id: '#x' }] });
    expect(refs.hasPart).toEqual([{ '@type': 'WebPage', '@id': '#x' }]);
    expect(await first(C.WebPageSchema, { title: 'P' })).not.toHaveProperty('hasPart');
  });

  const invalid: Array<[string, any, Record<string, unknown>, RegExp]> = [
    ['selector with a free page (Article)', C.ArticleSchema, { ...article, paywalledSelector: '.p' }, /isAccessibleForFree/],
    ['selector with isAccessibleForFree true (Article)', C.ArticleSchema, { ...article, isAccessibleForFree: true, paywalledSelector: '.p' }, /isAccessibleForFree/],
    ['selector with a free page (WebPage)', C.WebPageSchema, { title: 'P', paywalledSelector: '.p' }, /isAccessibleForFree/],
    ['empty selector', C.ArticleSchema, { ...article, isAccessibleForFree: false, paywalledSelector: ' ' }, /paywalledSelector/],
    ['empty selector list', C.WebPageSchema, { title: 'P', isAccessibleForFree: false, paywalledSelector: [] }, /paywalledSelector/],
  ];
  test.each(invalid)('rejects %s', async (_label, component, props, message) => {
    await expect(render(component, props)).rejects.toThrow(message);
  });

  test('isAccessibleForFree false without a paywalled section is a missing recommendation', async () => {
    const without = await first(C.ArticleSchema, { ...article, isAccessibleForFree: false });
    expect(missingRecommended(without)).toContain('hasPart (WebPageElement with cssSelector for the paywalled section)');
    const refsOnly = await first(C.WebPageSchema, { title: 'P', isAccessibleForFree: false, hasPart: [{ id: '#x' }] });
    expect(missingRecommended(refsOnly).some((f) => f.startsWith('hasPart'))).toBe(true);
    const marked = await first(C.ArticleSchema, { ...article, isAccessibleForFree: false, paywalledSelector: '.p' });
    expect(missingRecommended(marked).some((f) => f.startsWith('hasPart'))).toBe(false);
    expect(missingRecommended(await first(C.ArticleSchema, article)).some((f) => f.startsWith('hasPart'))).toBe(false);
  });

  test('web-checks asks for a marked paywalled section', () => {
    const missing = (data: any) => webChecks().assess([JSON.stringify({ '@context': 'https://schema.org', ...data })]).blocks[0].nodes
      .flatMap((node) => node.assessments).filter((a) => a.feature === 'paywalled_content').flatMap((a) => a.missing_recommended ?? []);
    expect(missing({ '@type': 'WebPage', name: 'P', isAccessibleForFree: false })).toEqual(['hasPart']);
    expect(missing({
      '@type': 'WebPage', name: 'P', isAccessibleForFree: false,
      hasPart: { '@type': 'WebPageElement', isAccessibleForFree: false, cssSelector: '.p' },
    })).toEqual([]);
    expect(missing({ '@type': 'WebPage', name: 'P', isAccessibleForFree: true })).toEqual([]);
  });
});

describe('retired Google features', () => {
  test('FAQPage and a WebSite SearchAction are marked in the Dev Toolbar', async () => {
    const faq = await first(C.FAQSchema, { questions: [{ question: 'Q?', answer: 'A.' }] });
    expect(retiredFeatureNote(faq)).toMatch(/No rich result anymore.*7 May 2026/);
    const site = await first(C.WebSiteSchema, { name: 'S', searchQueryInput: 'q' });
    expect(retiredFeatureNote(site)).toMatch(/No rich result anymore.*November 2024/);
  });

  test('other markup is not marked; both components keep their output', async () => {
    expect(retiredFeatureNote(await first(C.WebSiteSchema, { name: 'S' }))).toBeUndefined();
    expect(retiredFeatureNote(await first(C.ArticleSchema, article))).toBeUndefined();
    expect(retiredFeatureNote({ '@type': ['WebSite'], potentialAction: [{ '@type': 'ReadAction' }] })).toBeUndefined();
    const site = await first(C.WebSiteSchema, { name: 'S', searchQueryInput: 'q' });
    expect(site.potentialAction['@type']).toBe('SearchAction');
  });
});
