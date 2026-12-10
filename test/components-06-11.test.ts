import { beforeEach, describe, expect, test, vi } from 'vitest';
import * as C from '../src/components/index.ts';
import { collectWarnings } from '../src/toolbar/checks.ts';
import { generateMetaTags } from '../src/utils/meta.ts';
import { missingRecommended } from '../src/zod.ts';
import { render } from './helpers.ts';

const config = vi.hoisted(() => ({ current: {} as Record<string, any> }));
vi.mock('virtual:astro-structured-data/config', () => ({ getGlobalConfig: () => config.current }));

beforeEach(() => {
  config.current = { siteUrl: 'https://example.com', useGraph: false, generateMeta: false };
});

const first = async (component: any, props: Record<string, unknown>, path?: string) =>
  (await render(component, props, {}, path)).scripts[0].data;

describe('ItemListSchema', () => {
  test('summary list: numbered URLs, optional names, order as schema.org enumeration', async () => {
    const data = await first(C.ItemListSchema, {
      id: 'https://example.com/projects/#list',
      name: 'Projects',
      itemListOrder: 'Descending',
      items: [{ url: 'https://example.com/a/', name: 'A' }, { url: 'https://example.com/b/' }],
    });
    expect(data).toEqual({
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      '@id': 'https://example.com/projects/#list',
      name: 'Projects',
      itemListOrder: 'https://schema.org/ItemListOrderDescending',
      numberOfItems: 2,
      itemListElement: [
        { '@type': 'ListItem', position: 1, url: 'https://example.com/a/', name: 'A' },
        { '@type': 'ListItem', position: 2, url: 'https://example.com/b/' },
      ],
    });
  });

  test('embedded items keep their own type; references become @id links', async () => {
    const data = await first(C.ItemListSchema, {
      items: [
        { item: { '@type': 'SoftwareSourceCode', name: 'one', codeRepository: 'https://github.com/x/one' } },
        { item: { '@type': 'SoftwareSourceCode', name: 'two' } },
      ],
    });
    expect(data.itemListElement[0]).toEqual({
      '@type': 'ListItem', position: 1,
      item: { '@type': 'SoftwareSourceCode', name: 'one', codeRepository: 'https://github.com/x/one' },
    });
    const refs = await first(C.ItemListSchema, { items: [{ reference: { id: '#a' } }, { reference: { type: 'Article', id: '#b' } }] });
    expect(refs.itemListElement.map((el: any) => el.item)).toEqual([
      { '@type': 'Thing', '@id': '#a' },
      { '@type': 'Article', '@id': '#b' },
    ]);
  });

  const invalid: Array<[string, Record<string, unknown>, RegExp]> = [
    ['no items', { items: [] }, /items/],
    ['an entry without content', { items: [{}] }, /exactly one of/],
    ['an entry with url and item', { items: [{ url: '/a/', item: { '@type': 'Thing' } }] }, /exactly one of/],
    ['URLs mixed with embedded items', { items: [{ url: '/a/' }, { item: { '@type': 'Thing' } }] }, /URLs only/],
    ['embedded items of different types', { items: [{ item: { '@type': 'Article' } }, { item: { '@type': 'Product' } }] }, /same @type/],
    ['an embedded item without @type', { items: [{ item: { name: 'x' } }] }, /@type/],
    ['a name without url', { items: [{ item: { '@type': 'Thing' }, name: 'x' }] }, /together with "url"/],
    ['a reference without id or url', { items: [{ reference: { name: 'x' } }] }, /"id" or "url"/],
    ['an unknown order', { itemListOrder: 'Random', items: [{ url: '/a/' }] }, /itemListOrder/],
  ];
  test.each(invalid)('rejects %s', async (_label, props, message) => {
    await expect(render(C.ItemListSchema, props)).rejects.toThrow(message);
  });
});

describe('CollectionPageSchema: mainEntity and the rest', () => {
  const base = { name: 'Series', description: 'All parts' };

  test('a page without products takes its list from mainEntity', async () => {
    const data = await first(C.CollectionPageSchema, {
      ...base,
      mainEntity: { name: 'Parts', items: [{ reference: { type: 'Article', id: '#part-1' } }] },
      author: { id: 'https://example.com/#ada' },
      primaryImageOfPage: '/cover.jpg',
    });
    expect(data.mainEntity).toEqual({
      '@type': 'ItemList', name: 'Parts', numberOfItems: 1,
      itemListElement: [{ '@type': 'ListItem', position: 1, item: { '@type': 'Article', '@id': '#part-1' } }],
    });
    expect(data.author).toEqual({ '@type': 'Person', '@id': 'https://example.com/#ada' });
    expect(data.primaryImageOfPage).toEqual({ '@type': 'ImageObject', url: 'https://example.com/cover.jpg' });
    expect(data.url).toBe('https://example.com/blog/post/');
  });

  test('products still produce the same product list', async () => {
    const data = await first(C.CollectionPageSchema, { ...base, products: [{ name: 'P', url: '/p/', price: 5, priceCurrency: 'EUR' }] });
    expect(data.mainEntity).toEqual({
      '@type': 'ItemList', numberOfItems: 1,
      itemListElement: [{
        '@type': 'ListItem', position: 1,
        item: { '@type': 'Product', name: 'P', url: 'https://example.com/p/', offers: { '@type': 'Offer', price: 5, priceCurrency: 'EUR' } },
      }],
    });
  });

  test.each([
    ['neither products nor mainEntity', {}, /Needs "products" or "mainEntity"/],
    ['an empty products list', { products: [] }, /At least one product is required/],
    ['products and mainEntity together', { products: [{ name: 'P', url: '/p/' }], mainEntity: { items: [{ url: '/a/' }] } }, /Use only one of/],
    ['an invalid mainEntity list', { mainEntity: { items: [{ url: '/a/' }, { item: { '@type': 'Thing' } }] } }, /URLs only/],
    ['an author without id or url', { products: [{ name: 'P', url: '/p/' }], author: { name: 'x' } }, /"id" or "url"/],
  ])('rejects %s', async (_label, props, message) => {
    await expect(render(C.CollectionPageSchema, { ...base, ...props })).rejects.toThrow(message);
  });

  test('the toolbar accepts lists of any one type and warns about mixed ones', () => {
    const page = (items: unknown[]) => ({
      '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'X',
      mainEntity: { '@type': 'ItemList', itemListElement: items.map((item, i) => ({ '@type': 'ListItem', position: i + 1, item })) },
    });
    expect(collectWarnings(page([{ '@type': 'Article' }, { '@type': 'Article' }]), false)).toEqual([]);
    expect(collectWarnings(page([{ '@type': 'Article' }, { '@type': 'Product' }]), false)).toEqual([
      'CollectionPage list items should all have the same type (found Article, Product)',
    ]);
  });
});

describe('SoftwareSourceCodeSchema', () => {
  test('outputs a project with repository, language, license and references', async () => {
    const data = await first(C.SoftwareSourceCodeSchema, {
      id: 'https://example.com/projects/lib/#project',
      name: 'lib',
      description: 'A library',
      url: 'https://example.com/projects/lib/',
      codeRepository: 'https://github.com/example/lib',
      programmingLanguage: ['TypeScript', 'Rust'],
      license: 'https://opensource.org/license/mit',
      author: { id: 'https://example.com/#ada' },
      subjectOf: { type: 'BlogPosting', id: 'https://example.com/blog/lib/#article' },
    });
    expect(data).toEqual({
      '@context': 'https://schema.org',
      '@type': 'SoftwareSourceCode',
      '@id': 'https://example.com/projects/lib/#project',
      name: 'lib',
      description: 'A library',
      url: 'https://example.com/projects/lib/',
      codeRepository: 'https://github.com/example/lib',
      programmingLanguage: ['TypeScript', 'Rust'],
      license: 'https://opensource.org/license/mit',
      author: { '@type': 'Person', '@id': 'https://example.com/#ada' },
      subjectOf: { '@type': 'BlogPosting', '@id': 'https://example.com/blog/lib/#article' },
    });
  });

  test.each([
    ['no name', {}, /name/],
    ['a repository that is not an http(s) URL', { name: 'x', codeRepository: 'git@github.com:x/y.git' }, /codeRepository/],
    ['a subjectOf without id or url', { name: 'x', subjectOf: { name: 'y' } }, /"id" or "url"/],
    ['an unknown prop', { name: 'x', version: '1' }, /version/],
  ])('rejects %s', async (_label, props, message) => {
    await expect(render(C.SoftwareSourceCodeSchema, props)).rejects.toThrow(message);
  });
});

describe('CreativeWorkSchema', () => {
  test('a reference page: CreativeWork with about, creator and mainEntityOfPage', async () => {
    const data = await first(C.CreativeWorkSchema, {
      id: 'https://example.com/work/#referenz',
      name: 'Picture platform',
      description: 'A school project',
      url: 'https://example.com/work/',
      inLanguage: 'de-DE',
      about: { type: 'SoftwareApplication', id: 'https://example.com/work/#app' },
      creator: { id: 'https://example.com/#ada' },
      mainEntityOfPage: { id: 'https://example.com/work/' },
    });
    expect(data).toEqual({
      '@context': 'https://schema.org',
      '@type': 'CreativeWork',
      '@id': 'https://example.com/work/#referenz',
      name: 'Picture platform',
      description: 'A school project',
      url: 'https://example.com/work/',
      inLanguage: 'de-DE',
      about: { '@type': 'SoftwareApplication', '@id': 'https://example.com/work/#app' },
      creator: { '@type': 'Person', '@id': 'https://example.com/#ada' },
      mainEntityOfPage: { '@type': 'WebPage', '@id': 'https://example.com/work/' },
    });
  });

  const seriesId = 'https://example.com/series/astro/#series';
  const articleId = (n: number) => `https://example.com/blog/part-${n}/#article`;

  test('a series lists its articles by @id, and an article points back with isPartOf', async () => {
    const series = await first(C.CreativeWorkSchema, {
      type: 'CreativeWorkSeries',
      id: seriesId,
      name: 'Astro series',
      hasPart: [
        { type: 'BlogPosting', id: articleId(1), headline: 'Part 1', url: 'https://example.com/blog/part-1/' },
        { type: 'BlogPosting', id: articleId(2) },
      ],
    });
    expect(series['@type']).toBe('CreativeWorkSeries');
    expect(series.hasPart).toEqual([
      { '@type': 'BlogPosting', '@id': articleId(1), headline: 'Part 1', url: 'https://example.com/blog/part-1/' },
      { '@type': 'BlogPosting', '@id': articleId(2) },
    ]);

    const article = await first(C.ArticleSchema, {
      title: 'Part 1', description: 'First', datePublished: '2026-01-01', authorName: 'Ada',
      id: articleId(1),
      isPartOf: { type: 'CreativeWorkSeries', id: seriesId },
    });
    expect(article['@id']).toBe(articleId(1));
    expect(article.isPartOf).toEqual({ '@type': 'CreativeWorkSeries', '@id': seriesId });
  });

  test.each([
    ['an unknown type', { name: 'x', type: 'Book' }, /type/],
    ['a part without id or url', { name: 'x', hasPart: [{ headline: 'h' }] }, /"id" or "url"/],
    ['an empty part list', { name: 'x', hasPart: [] }, /hasPart/],
    ['mainEntityOfPage without id or url', { name: 'x', mainEntityOfPage: { name: 'y' } }, /"id" or "url"/],
  ])('rejects %s', async (_label, props, message) => {
    await expect(render(C.CreativeWorkSchema, props)).rejects.toThrow(message);
  });
});

describe('SoftwareAppSchema: type and inLanguage', () => {
  test.each(['SoftwareApplication', 'WebApplication', 'MobileApplication'])('outputs %s', async (type) => {
    const data = await first(C.SoftwareAppSchema, { name: 'App', type, inLanguage: 'de-DE' });
    expect(data['@type']).toBe(type);
    expect(data.inLanguage).toBe('de-DE');
  });

  test('stays a SoftwareApplication without type', async () => {
    const data = await first(C.SoftwareAppSchema, { name: 'App' });
    expect(data['@type']).toBe('SoftwareApplication');
    expect(data).not.toHaveProperty('inLanguage');
  });

  test('rejects other types', async () => {
    await expect(render(C.SoftwareAppSchema, { name: 'App', type: 'Game' })).rejects.toThrow(/type/);
  });

  test('the sub-types are checked for recommended fields like SoftwareApplication', () => {
    expect(missingRecommended({ '@type': 'WebApplication', name: 'App' })).toEqual(missingRecommended({ '@type': 'SoftwareApplication', name: 'App' }));
    expect(missingRecommended({ '@type': 'MobileApplication', name: 'App' })).toContain('operatingSystem');
  });

  test('meta tags are generated for the sub-types as for SoftwareApplication', () => {
    const context = { siteUrl: 'https://example.com', canonicalUrl: 'https://example.com/app/' };
    for (const type of ['SoftwareApplication', 'WebApplication', 'MobileApplication']) {
      const seo = generateMetaTags({ '@type': type, name: 'App', description: 'Does things' }, context);
      expect(seo.openGraph['og:title']).toBe('App');
      expect(seo.description).toBe('Does things');
    }
  });
});

describe('LocalBusinessSchema: offers per offer catalog item', () => {
  test('an item can carry offers on the offered service', async () => {
    const data = await first(C.LocalBusinessSchema, {
      name: 'Shop',
      offerCatalog: {
        name: 'Leistungen',
        items: [
          { name: 'Audit', offers: { priceSpecification: { minPrice: 500, maxPrice: 900, priceCurrency: 'EUR' } } },
          { name: 'Hosting', offers: [{ price: 10, priceCurrency: 'EUR' }] },
          { name: 'Beratung' },
        ],
      },
    });
    const offered = data.hasOfferCatalog.itemListElement.map((el: any) => el.itemOffered);
    expect(offered[0].offers).toEqual({
      '@type': 'Offer',
      priceSpecification: { '@type': 'PriceSpecification', minPrice: 500, maxPrice: 900, priceCurrency: 'EUR' },
    });
    expect(offered[1].offers).toEqual([{ '@type': 'Offer', price: 10, priceCurrency: 'EUR' }]);
    expect(offered[2]).not.toHaveProperty('offers');
  });

  test('offers are validated like on a Service', async () => {
    await expect(render(C.LocalBusinessSchema, {
      name: 'Shop',
      offerCatalog: { name: 'L', items: [{ name: 'Audit', offers: { price: 10 } }] },
    })).rejects.toThrow(/offerCatalog\.items\[0\]\.offers/);
  });
});

describe('AutoBreadcrumbSchema: trailingSlash', () => {
  const items = async (props: Record<string, unknown>, path = '/blog/post/') =>
    (await first(C.AutoBreadcrumbSchema, props, path)).itemListElement.map((el: any) => el.item);

  test('ignore (default) leaves generated URLs without a slash and others as given', async () => {
    expect(await items({ appendBreadcrumbs: [{ name: 'X', url: '/x/' }] })).toEqual([
      'https://example.com/', 'https://example.com/blog', 'https://example.com/blog/post', 'https://example.com/x/',
    ]);
  });

  test('always: every URL ends with a slash, the query and hash stay', async () => {
    expect(await items({ trailingSlash: 'always', appendBreadcrumbs: [{ name: 'X', url: '/x?a=1#h' }] })).toEqual([
      'https://example.com/', 'https://example.com/blog/', 'https://example.com/blog/post/', 'https://example.com/x/?a=1#h',
    ]);
  });

  test('never: no URL ends with a slash except the root', async () => {
    expect(await items({ trailingSlash: 'never', prependBreadcrumbs: [{ name: 'X', url: '/x/' }] })).toEqual([
      'https://example.com/', 'https://example.com/x', 'https://example.com/blog', 'https://example.com/blog/post',
    ]);
  });

  test('the default comes from the Astro config, the prop overrides it', async () => {
    config.current.trailingSlash = 'always';
    expect(await items({})).toEqual(['https://example.com/', 'https://example.com/blog/', 'https://example.com/blog/post/']);
    expect(await items({ trailingSlash: 'never' })).toEqual(['https://example.com/', 'https://example.com/blog', 'https://example.com/blog/post']);
    config.current.trailingSlash = 'ignore';
    expect(await items({})).toEqual(['https://example.com/', 'https://example.com/blog', 'https://example.com/blog/post']);
  });

  test('rejects other values', async () => {
    await expect(render(C.AutoBreadcrumbSchema, { trailingSlash: 'sometimes' })).rejects.toThrow(/trailingSlash/);
  });
});
