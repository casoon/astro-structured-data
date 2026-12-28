import { beforeEach, describe, expect, test, vi } from 'vitest';
import * as C from '../src/components/index.ts';
import { missingRecommended, validateRecommended, type SchemaType } from '../src/zod.ts';
import { address, render } from './helpers.ts';
import { webChecks } from '../src/utils/web-checks.ts';
import { nodeFindings } from '../src/utils/assessment.ts';

const config = vi.hoisted(() => ({ current: {} as Record<string, any> }));
vi.mock('virtual:astro-structured-data/config', () => ({ getGlobalConfig: () => config.current }));

beforeEach(() => {
  config.current = { siteUrl: 'https://example.com', useGraph: false, generateMeta: false };
});

interface Case {
  name: string;
  component: any;
  type: SchemaType;
  minimal: Record<string, unknown>;
  /** Minimal props plus every recommended prop. */
  full: Record<string, unknown>;
}

const article = { title: 'Title', description: 'Description', datePublished: '2026-01-01', authorName: 'Ada' };
const event = { name: 'Meetup', startDate: '2026-05-01T18:00:00+02:00', locationName: 'Hall', locationAddress: address };
const job = { title: 'Developer', description: 'Build things', datePosted: '2026-01-01', hiringOrganizationName: 'ACME', jobLocation: address };
const product = { name: 'Gadget', description: 'A gadget', imageUrl: '/gadget.jpg' };
const recipe = { name: 'Cake', description: 'Tasty', imageUrl: '/cake.jpg', authorName: 'Ada', ingredients: ['Flour'], instructions: ['Bake'] };
const video = { name: 'Clip', description: 'A clip', thumbnailUrl: '/thumb.jpg', uploadDate: '2026-01-01', embedUrl: 'https://www.youtube.com/embed/x' };

const cases: Case[] = [
  {
    name: 'ArticleSchema', component: C.ArticleSchema, type: 'BlogPosting', minimal: article,
    full: { ...article, dateModified: '2026-01-02', imageUrl: '/img.jpg', publisherName: 'Pub', publisherLogo: '/logo.png' },
  },
  { name: 'AutoBreadcrumbSchema', component: C.AutoBreadcrumbSchema, type: 'BreadcrumbList', minimal: {}, full: {} },
  {
    name: 'BreadcrumbSchema', component: C.BreadcrumbSchema, type: 'BreadcrumbList',
    minimal: { items: [{ name: 'Home', url: '/' }, { name: 'Blog', url: '/blog/' }] },
    full: { items: [{ name: 'Home', url: '/' }, { name: 'Blog', url: '/blog/' }] },
  },
  {
    name: 'CollectionPageSchema', component: C.CollectionPageSchema, type: 'CollectionPage',
    minimal: { name: 'Shop', description: 'All', products: [{ name: 'P', url: '/p' }] },
    full: { name: 'Shop', description: 'All', products: [{ name: 'P', url: '/p' }] },
  },
  {
    name: 'EventSchema', component: C.EventSchema, type: 'Event', minimal: event,
    full: {
      ...event, endDate: '2026-05-01T22:00:00+02:00', description: 'Talks', imageUrl: '/e.jpg',
      url: 'https://tickets.example.org/meetup', price: 0, priceCurrency: 'EUR', organizer: { name: 'Org' },
    },
  },
  {
    name: 'FAQSchema', component: C.FAQSchema, type: 'FAQPage',
    minimal: { questions: [{ question: 'Why?', answer: 'Because.' }] },
    full: { questions: [{ question: 'Why?', answer: 'Because.' }] },
  },
  {
    name: 'JobPostingSchema', component: C.JobPostingSchema, type: 'JobPosting', minimal: job,
    full: {
      ...job, validThrough: '2026-12-31', employmentType: 'FULL_TIME',
      baseSalary: { value: 50000, currency: 'EUR', unit: 'YEAR' }, identifier: { name: 'ACME', value: 'J-1' }, directApply: true,
    },
  },
  {
    name: 'LocalBusinessSchema', component: C.LocalBusinessSchema, type: 'LocalBusiness', minimal: { name: 'Shop' },
    full: {
      name: 'Shop', url: 'https://shop.example.org', imageUrl: '/shop.jpg', telephone: '+49 30 123', address,
      geo: { latitude: 52.5, longitude: 13.4 }, openingHours: ['Mo-Fr 09:00-18:00', 'Sa 10:00-14:00'], sameAs: ['https://x.com/shop'],
    },
  },
  {
    name: 'OrganizationSchema', component: C.OrganizationSchema, type: 'Organization', minimal: { name: 'ACME' },
    full: { name: 'ACME', sameAs: ['https://x.com/acme'], telephone: '+49 30 123', email: 'info@acme.example', address },
  },
  {
    name: 'ProductSchema', component: C.ProductSchema, type: 'Product', minimal: product,
    full: { ...product, price: '19.99', priceCurrency: 'EUR', brand: 'Brand', sku: 'SKU-1', ratingValue: 4.5, reviewCount: 3 },
  },
  {
    name: 'ProfilePageSchema', component: C.ProfilePageSchema, type: 'ProfilePage', minimal: { name: 'Ada' },
    full: { name: 'Ada', description: 'Engineer', imageUrl: '/ada.jpg', sameAs: ['https://x.com/ada'] },
  },
  {
    name: 'RecipeSchema', component: C.RecipeSchema, type: 'Recipe', minimal: recipe,
    full: {
      ...recipe, prepTime: 'PT10M', cookTime: 'PT20M', recipeYield: 4, recipeCategory: 'Dessert',
      recipeCuisine: 'German', calories: 300, ratingValue: 4, reviewCount: 2,
    },
  },
  {
    name: 'SoftwareAppSchema', component: C.SoftwareAppSchema, type: 'SoftwareApplication', minimal: { name: 'App' },
    full: {
      name: 'App', description: 'Does things', url: 'https://app.example.org', operatingSystem: 'Web',
      applicationCategory: 'DeveloperApplication', price: 0, priceCurrency: 'EUR', ratingValue: 4, reviewCount: 10,
    },
  },
  { name: 'PersonSchema', component: C.PersonSchema, type: 'Person', minimal: { name: 'Ada' }, full: { name: 'Ada' } },
  { name: 'ServiceSchema', component: C.ServiceSchema, type: 'Service', minimal: { name: 'Audit' }, full: { name: 'Audit' } },
  {
    name: 'ItemListSchema', component: C.ItemListSchema, type: 'ItemList', minimal: { items: [{ url: '/a/' }] },
    full: { name: 'List', itemListOrder: 'Ascending', items: [{ url: '/a/', name: 'A' }, { url: '/b/' }] },
  },
  {
    name: 'SoftwareSourceCodeSchema', component: C.SoftwareSourceCodeSchema, type: 'SoftwareSourceCode', minimal: { name: 'lib' },
    full: { name: 'lib', description: 'A library', codeRepository: 'https://github.com/example/lib', programmingLanguage: 'TypeScript', license: 'MIT' },
  },
  {
    name: 'DatasetSchema', component: C.DatasetSchema, type: 'Dataset',
    minimal: { name: 'Emissions', description: 'Annual fossil CO₂ emissions by country from 1850 to 2024.' },
    full: {
      name: 'Emissions', description: 'Annual fossil CO₂ emissions by country from 1850 to 2024.',
      creator: { type: 'Organization', name: 'ACME', url: 'https://acme.example/' }, license: 'https://creativecommons.org/licenses/by/4.0/',
      distribution: [{ contentUrl: '/emissions.csv', encodingFormat: 'text/csv' }],
    },
  },
  {
    name: 'CreativeWorkSchema', component: C.CreativeWorkSchema, type: 'CreativeWork', minimal: { name: 'Project' },
    full: { name: 'Project', description: 'A project', url: '/project/', inLanguage: 'de-DE' },
  },
  {
    name: 'VideoSchema', component: C.VideoSchema, type: 'VideoObject', minimal: video,
    full: { ...video, duration: 'PT1M30S', contentUrl: '/clip.mp4', interactionCount: 5, publisher: { name: 'Pub' } },
  },
  {
    name: 'WebPageSchema', component: C.WebPageSchema, type: 'WebPage', minimal: { title: 'Page' },
    full: {
      title: 'Page', description: 'About', datePublished: '2026-01-01', dateModified: '2026-01-02',
      image: '/page.jpg', author: { name: 'Ada' },
    },
  },
  { name: 'WebSiteSchema', component: C.WebSiteSchema, type: 'WebSite', minimal: { name: 'Site' }, full: { name: 'Site' } },
];

describe.each(cases)('$name', ({ name, component, type, minimal, full }) => {
  test('renders one JSON-LD block of the expected type and registers it', async () => {
    const locals: Record<string, any> = {};
    const { scripts } = await render(component, minimal, locals);

    expect(scripts).toHaveLength(1);
    expect(scripts[0].data['@context']).toBe('https://schema.org');
    expect(scripts[0].data['@type']).toBe(type);
    expect(locals.structuredDataGraph.map((item: any) => item['@type'])).toEqual([type]);
  });

  test('passes sitemap props as data attributes, not as JSON-LD', async () => {
    const { scripts } = await render(component, { ...minimal, changefreq: 'weekly', priority: 0.7 });

    expect(scripts[0].attrs).toContain('data-sitemap-changefreq="weekly"');
    expect(scripts[0].attrs).toContain('data-sitemap-priority="0.7"');
    expect(scripts[0].data).not.toHaveProperty('changefreq');
    expect(scripts[0].data).not.toHaveProperty('priority');
  });

  test('renders no sitemap attributes without sitemap props', async () => {
    const { scripts } = await render(component, minimal);
    expect(scripts[0].attrs).toBe('');
  });

  test('ignores attributes that belong to Astro (named slot, scoped-style ids)', async () => {
    const { scripts } = await render(component, { ...minimal, slot: 'head', 'data-astro-cid-kjarsomr': true });
    expect(scripts[0].data).not.toHaveProperty('slot');
    expect(scripts[0].data).not.toHaveProperty('data-astro-cid-kjarsomr');
  });

  test('rejects unknown props', async () => {
    await expect(render(component, { ...minimal, bogus: true })).rejects.toThrow(
      new RegExp(`<${name}> on /blog/post/ received invalid props[\\s\\S]*bogus`)
    );
  });

  test('rejects invalid sitemap props', async () => {
    await expect(render(component, { ...minimal, priority: 2 })).rejects.toThrow(/priority/);
    await expect(render(component, { ...minimal, changefreq: 'sometimes' })).rejects.toThrow(/changefreq/);
  });

  test('covers every recommended field when all recommended props are given', async () => {
    const { scripts } = await render(component, full);

    expect(validateRecommended(type, full)).toEqual([]);
    expect(missingRecommended(scripts[0].data)).toEqual([]);
  });
});

// Contract with web-checks (the single source of truth for Google's rules): the complete example
// output of every component passes without a missing required property.
const missingRequired = (data: unknown[]) =>
  webChecks().assess(data.map((item) => JSON.stringify(item))).blocks
    .flatMap((block) => block.nodes).flatMap((node) => node.assessments)
    .filter((assessment) => assessment.missing_required?.length)
    .map((assessment) => `${assessment.schema_type}/${assessment.feature}: ${assessment.missing_required!.join(', ')}`);

describe.each(cases)('web-checks contract: $name', ({ component, full }) => {
  test('complete props have no missing required properties', async () => {
    const { scripts } = await render(component, full);
    expect(missingRequired(scripts.map(({ data }) => data))).toEqual([]);
  });
});

// Components whose minimal props (only what the component itself requires) leave out something
// Google requires. The build warns about these; the list pins the known gaps.
test.each([
  ['LocalBusinessSchema', 'LocalBusiness/local_business: address'],
  ['ProductSchema', 'Product/product_snippet: review | aggregateRating | offers'],
  ['SoftwareAppSchema', 'SoftwareApplication/software_application: offers.price, aggregateRating | review'],
])('%s: minimal props leave out a property Google requires', async (name, gap) => {
  const { component, minimal } = cases.find((c) => c.name === name)!;
  const { scripts } = await render(component, minimal);
  expect(missingRequired(scripts.map(({ data }) => data))).toEqual([gap]);
});

describe('output safety', () => {
  test('escapes content that would close the script block', async () => {
    const title = '</script><script>alert(1)</script>';
    const { html, scripts } = await render(C.ArticleSchema, { ...article, title });

    expect(html).not.toContain('<script>alert(1)');
    expect(scripts).toHaveLength(1);
    expect(scripts[0].data.headline).toBe(title);
  });

  test('builds page URLs from siteUrl, not from the request origin', async () => {
    const { scripts } = await render(C.ArticleSchema, article);
    expect(scripts[0].data.mainEntityOfPage['@id']).toBe('https://example.com/blog/post/');

    const webPage = await render(C.WebPageSchema, { title: 'Page' });
    expect(webPage.scripts[0].data.url).toBe('https://example.com/blog/post/');
  });

  test('accepts Date objects and outputs ISO strings', async () => {
    const { scripts } = await render(C.ArticleSchema, { ...article, datePublished: new Date('2026-01-02T10:00:00Z') });
    expect(scripts[0].data.datePublished).toBe('2026-01-02T10:00:00.000Z');
  });

  test('keeps meta-only WebPage fields out of the JSON-LD but on the registered item', async () => {
    const locals: Record<string, any> = {};
    const alternates = [{ href: 'https://example.com/en/post/', hreflang: 'en' }];
    const { scripts } = await render(C.WebPageSchema, { title: 'Page', robots: 'noindex, nofollow', alternates }, locals);

    expect(scripts[0].data).not.toHaveProperty('robots');
    expect(scripts[0].data).not.toHaveProperty('alternates');
    expect(locals.structuredDataGraph[0]).toMatchObject({ robots: 'noindex, nofollow', alternates });
  });

  test('SchemaGraph renders nothing in inline mode', async () => {
    const locals: Record<string, any> = {};
    await render(C.ArticleSchema, article, locals);
    const { html } = await render(C.SchemaGraph, {}, locals);
    expect(html.trim()).toBe('');
  });
});

describe('no fabricated or dropped data', () => {
  test('Article omits the publisher instead of emitting an empty name', async () => {
    const { scripts } = await render(C.ArticleSchema, article);
    expect(scripts[0].data).not.toHaveProperty('publisher');
  });

  test('Article uses defaultArticlePublisher', async () => {
    config.current.defaultArticlePublisher = { name: 'Pub', logo: { url: '/logo.png' } };
    const { scripts } = await render(C.ArticleSchema, article);
    expect(scripts[0].data.publisher).toEqual({ '@type': 'Organization', name: 'Pub', logo: { '@type': 'ImageObject', url: 'https://example.com/logo.png' } });
  });

  test('publisher @id: explicit props, and the default id only for the default publisher', async () => {
    config.current.defaultArticlePublisher = { name: 'Pub', id: 'https://example.com/#org' };
    const ref = { '@id': 'https://example.com/#org' };

    expect((await render(C.ArticleSchema, article)).scripts[0].data.publisher).toMatchObject({ name: 'Pub', ...ref });
    expect((await render(C.WebPageSchema, { title: 'Page' })).scripts[0].data.publisher).toMatchObject({ name: 'Pub', ...ref });
    expect((await render(C.OrganizationSchema, {})).scripts[0].data).toMatchObject({ name: 'Pub', ...ref });
    const { hiringOrganizationName: _, ...withoutOrg } = job;
    expect((await render(C.JobPostingSchema, withoutOrg)).scripts[0].data.hiringOrganization).toMatchObject({ name: 'Pub', ...ref });

    expect((await render(C.ArticleSchema, { ...article, publisherName: 'Other' })).scripts[0].data.publisher).not.toHaveProperty('@id');
    expect((await render(C.WebPageSchema, { title: 'Page', publisher: { name: 'Other' } })).scripts[0].data.publisher).not.toHaveProperty('@id');
    expect((await render(C.OrganizationSchema, { name: 'Other' })).scripts[0].data).not.toHaveProperty('@id');
    expect((await render(C.JobPostingSchema, job)).scripts[0].data.hiringOrganization).not.toHaveProperty('@id');

    expect((await render(C.ArticleSchema, { ...article, publisherName: 'Other', publisherId: '#other' })).scripts[0].data.publisher['@id']).toBe('#other');
    expect((await render(C.WebPageSchema, { title: 'Page', publisher: { name: 'Other', id: '#other' } })).scripts[0].data.publisher['@id']).toBe('#other');
    expect((await render(C.OrganizationSchema, { name: 'Other', id: '#other' })).scripts[0].data['@id']).toBe('#other');
  });

  test('the default logo and the site URL are never given to another organization', async () => {
    config.current.defaultArticlePublisher = { name: 'Pub', logo: { url: '/logo.png' } };
    const logo = 'https://example.com/logo.png';
    const org = async (name: string) => (await render(C.JobPostingSchema, { ...job, hiringOrganizationName: name })).scripts[0].data.hiringOrganization;
    const publisher = async (props: object) => (await render(C.WebPageSchema, { title: 'Page', ...props })).scripts[0].data.publisher;

    expect(await org('Other')).toEqual({ '@type': 'Organization', name: 'Other' });
    expect(await org('Pub')).toMatchObject({ url: 'https://example.com', logo });
    expect(await publisher({ publisher: { name: 'Other' } })).toEqual({ '@type': 'Organization', name: 'Other' });
    expect(await publisher({ publisher: { name: 'Pub' } })).toMatchObject({ url: 'https://example.com', logo: { url: logo } });
    expect(await publisher({})).toMatchObject({ name: 'Pub', url: 'https://example.com', logo: { url: logo } });
  });

  test('Recipe calories get the unit only when the text has none', async () => {
    const calories = async (value: unknown) => (await render(C.RecipeSchema, { ...recipe, calories: value })).scripts[0].data.nutrition.calories;
    expect(await calories(220)).toBe('220 calories');
    expect(await calories('220')).toBe('220 calories');
    expect(await calories('90 calories')).toBe('90 calories');
    expect(await calories('250 kcal')).toBe('250 kcal');
  });

  test('WebPage @id matches the mainEntityOfPage of an Article on the same page', async () => {
    const page = (await render(C.WebPageSchema, { title: 'Page' })).scripts[0].data;
    const art = (await render(C.ArticleSchema, article)).scripts[0].data;
    expect(page['@id']).toBe(page.url);
    expect(page['@id']).toBe(art.mainEntityOfPage['@id']);
  });

  test('SearchAction placeholder matches query-input for any parameter name', async () => {
    const data = (await render(C.WebSiteSchema, { name: 'Site', searchQueryInput: 'find_me-2' })).scripts[0].data;
    expect(data.potentialAction.target.urlTemplate).toBe('https://example.com/?find_me-2={search_term_string}');
    expect(data.potentialAction['query-input']).toBe('required name=search_term_string');
  });

  test('linkable entities take an @id', async () => {
    const id = 'https://example.com/#x';
    expect((await render(C.WebSiteSchema, { name: 'Site', id })).scripts[0].data['@id']).toBe(id);
    expect((await render(C.ProfilePageSchema, { name: 'Ada', id })).scripts[0].data.mainEntity['@id']).toBe(id);
    expect((await render(C.LocalBusinessSchema, { name: 'Shop', id })).scripts[0].data['@id']).toBe(id);
    const ev = (await render(C.EventSchema, { ...event, organizer: { name: 'Org', id }, performer: { name: 'Ada', id } })).scripts[0].data;
    expect([ev.organizer['@id'], ev.performer['@id']]).toEqual([id, id]);
    expect((await render(C.VideoSchema, { ...video, publisher: { name: 'Pub', id } })).scripts[0].data.publisher['@id']).toBe(id);
    expect((await render(C.JobPostingSchema, { ...job, hiringOrganizationId: id })).scripts[0].data.hiringOrganization['@id']).toBe(id);
    expect((await render(C.RecipeSchema, { ...recipe, authorId: id })).scripts[0].data.author['@id']).toBe(id);
    await expect(render(C.RecipeSchema, { ...recipe, authorName: ['Ada', 'Bob'], authorId: id })).rejects.toThrow(/authorId/);
  });

  test('Article takes an @id and typed isPartOf / hasPart references', async () => {
    const data = (await render(C.ArticleSchema, {
      ...article,
      id: '#part-2',
      isPartOf: { type: 'CreativeWorkSeries', id: '/blog/astro-seo/#series', headline: 'Astro SEO' },
      seriesPosition: 2,
    })).scripts[0].data;
    expect(data['@id']).toBe('#part-2');
    expect(data.isPartOf).toEqual({ '@type': 'CreativeWorkSeries', '@id': '/blog/astro-seo/#series', headline: 'Astro SEO' });
    expect(data.position).toBe(2);

    const series = (await render(C.ArticleSchema, {
      ...article,
      hasPart: [{ id: '#part-1', position: 1 }, { type: 'WebPage', url: '/blog/astro-seo/part-2/', headline: 'Part 2' }],
    })).scripts[0].data;
    expect(series.hasPart).toEqual([
      { '@type': 'BlogPosting', '@id': '#part-1', position: 1 },
      { '@type': 'WebPage', url: 'https://example.com/blog/astro-seo/part-2/', headline: 'Part 2' },
    ]);
    expect((await render(C.ArticleSchema, article)).scripts[0].data).not.toHaveProperty('@id');
  });

  test('Article isPartOf / hasPart rules', async () => {
    await expect(render(C.ArticleSchema, { ...article, isPartOf: { headline: 'Series' } })).rejects.toThrow(/"id" or "url"/);
    await expect(render(C.ArticleSchema, { ...article, hasPart: [{ headline: 'Part' }] })).rejects.toThrow(/"id" or "url"/);
    await expect(render(C.ArticleSchema, { ...article, isPartOf: { id: '#s' }, isPartOfHeadline: 'S', isPartOfUrl: '/s/' })).rejects.toThrow(/Use only one of/);
    await expect(render(C.ArticleSchema, { ...article, seriesPosition: 1 })).rejects.toThrow(/seriesPosition/);
  });

  test('Article about / mentions references', async () => {
    const data = (await render(C.ArticleSchema, {
      ...article,
      about: { type: 'SoftwareSourceCode', id: 'https://example.com/projects/x/#software' },
      mentions: [{ id: '#a' }, { url: 'https://b.example/' }],
    })).scripts[0].data;
    expect(data.about).toEqual({ '@type': 'SoftwareSourceCode', '@id': 'https://example.com/projects/x/#software' });
    expect(data.mentions).toEqual([{ '@type': 'Thing', '@id': '#a' }, { '@type': 'Thing', url: 'https://b.example/' }]);
  });

  test('Article about / mentions rules', async () => {
    await expect(render(C.ArticleSchema, { ...article, about: { name: 'Topic' } })).rejects.toThrow(/"id" or "url"/);
    await expect(render(C.ArticleSchema, { ...article, mentions: [{ id: '#a' }, { type: 'Thing' }] })).rejects.toThrow(/"id" or "url"/);
    await expect(render(C.ArticleSchema, { ...article, about: { id: '#a', sameAs: 'https://x.example/' } })).rejects.toThrow(/sameAs/);
    await expect(render(C.ArticleSchema, { ...article, mentions: { id: '#a', position: 1 } })).rejects.toThrow(/position/);
  });

  test('main entities take an @id', async () => {
    const id = '#entity';
    const cases: [any, any][] = [
      [C.ProductSchema, product], [C.EventSchema, event], [C.RecipeSchema, recipe], [C.VideoSchema, video],
      [C.JobPostingSchema, job], [C.SoftwareAppSchema, { name: 'App' }],
      [C.CollectionPageSchema, { name: 'List', description: 'Items', products: [{ name: 'Gadget', url: '/gadget/' }] }],
      [C.BreadcrumbSchema, { items: [{ name: 'Home', url: '/' }, { name: 'Blog', url: '/blog/' }] }],
      [C.FAQSchema, { questions: [{ question: 'Q?', answer: 'A.' }] }],
    ];
    for (const [component, props] of cases) {
      expect((await render(component, { ...props, id })).scripts[0].data['@id']).toBe(id);
      expect((await render(component, props)).scripts[0].data).not.toHaveProperty('@id');
    }
  });

  test('Product relations', async () => {
    const data = (await render(C.ProductSchema, {
      ...product,
      id: '/shirt/red/#product',
      isVariantOf: { id: '/shirt/#group' },
      hasVariant: [{ id: '/shirt/blue/#product' }],
      isRelatedTo: { url: '/hat/', type: 'Product' },
      isAccessoryOrSparePartFor: [{ id: '/shirt/#group' }, { id: '/pants/#group' }],
    })).scripts[0].data;
    expect(data.isVariantOf).toEqual({ '@type': 'ProductGroup', '@id': '/shirt/#group' });
    expect(data.hasVariant).toEqual([{ '@type': 'Product', '@id': '/shirt/blue/#product' }]);
    expect(data.isRelatedTo).toEqual({ '@type': 'Product', url: 'https://example.com/hat/' });
    expect(data.isAccessoryOrSparePartFor).toHaveLength(2);
    await expect(render(C.ProductSchema, { ...product, isVariantOf: { name: 'Shirt' } })).rejects.toThrow(/"id" or "url"/);
  });

  test('organization, event and page relations', async () => {
    const org = (await render(C.OrganizationSchema, {
      name: 'Branch', parentOrganization: { id: '#hq' }, subOrganization: [{ id: '#a' }, { type: 'LocalBusiness', id: '#b' }],
    })).scripts[0].data;
    expect(org.parentOrganization).toEqual({ '@type': 'Organization', '@id': '#hq' });
    expect(org.subOrganization[1]).toEqual({ '@type': 'LocalBusiness', '@id': '#b' });
    expect((await render(C.LocalBusinessSchema, { name: 'Shop', parentOrganization: { id: '#hq' } })).scripts[0].data.parentOrganization['@id']).toBe('#hq');

    const ev = (await render(C.EventSchema, { ...event, superEvent: { id: '#festival' }, subEvent: [{ id: '#talk' }] })).scripts[0].data;
    expect(ev.superEvent).toEqual({ '@type': 'Event', '@id': '#festival' });
    expect(ev.subEvent).toEqual([{ '@type': 'Event', '@id': '#talk' }]);

    const pageData = (await render(C.WebPageSchema, { title: 'Page', isPartOf: { id: '/#website', name: 'Site' } })).scripts[0].data;
    expect(pageData.isPartOf).toEqual({ '@type': 'WebSite', '@id': '/#website', name: 'Site' });
    for (const [component, props] of [[C.RecipeSchema, recipe], [C.VideoSchema, video], [C.SoftwareAppSchema, { name: 'App' }]] as const) {
      const d = (await render(component, { ...props, isPartOf: { type: 'CreativeWorkSeries', id: '#series' }, hasPart: [{ id: '#p', position: 1 }] })).scripts[0].data;
      expect(d.isPartOf).toEqual({ '@type': 'CreativeWorkSeries', '@id': '#series' });
      expect(d.hasPart).toEqual([{ '@type': 'CreativeWork', '@id': '#p', position: 1 }]);
    }
  });

  test('defaultLocalBusiness.id only applies to the default business', async () => {
    config.current.defaultLocalBusiness = { name: 'Default Shop', id: '#shop' };
    expect((await render(C.LocalBusinessSchema, {})).scripts[0].data['@id']).toBe('#shop');
    expect((await render(C.LocalBusinessSchema, { name: 'Other' })).scripts[0].data).not.toHaveProperty('@id');
  });

  test('defaultLocalBusiness organization relations apply unless overridden by props', async () => {
    config.current.defaultLocalBusiness = { name: 'Branch', parentOrganization: { id: '#parent' }, subOrganization: [{ id: '#sub' }] };
    const data = (await render(C.LocalBusinessSchema, {})).scripts[0].data;
    expect(data.parentOrganization).toEqual({ '@type': 'Organization', '@id': '#parent' });
    expect(data.subOrganization).toEqual([{ '@type': 'Organization', '@id': '#sub' }]);
    const overridden = (await render(C.LocalBusinessSchema, { parentOrganization: { id: '#hq' }, subOrganization: [{ id: '#other' }] })).scripts[0].data;
    expect(overridden.parentOrganization).toEqual({ '@type': 'Organization', '@id': '#hq' });
    expect(overridden.subOrganization).toEqual([{ '@type': 'Organization', '@id': '#other' }]);
  });

  test('LocalBusiness areaServed and founder, also from defaultLocalBusiness', async () => {
    const data = (await render(C.LocalBusinessSchema, {
      name: 'Shop',
      areaServed: [{ type: 'City', name: 'Rostock' }, { type: 'State', name: 'Mecklenburg-Vorpommern' }, 'Schwerin', { name: 'Ostsee' }],
      founder: { id: '#founder' },
    })).scripts[0].data;
    expect(data.areaServed).toEqual([
      { '@type': 'City', name: 'Rostock' },
      { '@type': 'State', name: 'Mecklenburg-Vorpommern' },
      'Schwerin',
      { '@type': 'Place', name: 'Ostsee' },
    ]);
    expect(data.founder).toEqual({ '@type': 'Person', '@id': '#founder' });

    config.current.defaultLocalBusiness = { name: 'Shop', areaServed: 'Rostock', founder: [{ type: 'Organization', id: '#org' }] };
    const fromDefaults = (await render(C.LocalBusinessSchema, {})).scripts[0].data;
    expect(fromDefaults.areaServed).toBe('Rostock');
    expect(fromDefaults.founder).toEqual([{ '@type': 'Organization', '@id': '#org' }]);
    expect((await render(C.LocalBusinessSchema, { areaServed: { type: 'City', name: 'Schwerin' } })).scripts[0].data.areaServed)
      .toEqual({ '@type': 'City', name: 'Schwerin' });
  });

  test('LocalBusiness subtype, rating and offer catalog, also from defaultLocalBusiness', async () => {
    const data = (await render(C.LocalBusinessSchema, {
      type: 'Physiotherapy',
      name: 'Praxis',
      ratingValue: 4.9,
      reviewCount: 88,
      offerCatalog: {
        name: 'Leistungen',
        items: [{ name: 'Krankengymnastik', url: '/leistungen/kg/' }, { name: 'Gutschein', type: 'Product', description: 'Für alle Leistungen' }],
      },
    })).scripts[0].data;
    expect(data['@type']).toBe('Physiotherapy');
    expect(data.aggregateRating).toEqual({ '@type': 'AggregateRating', ratingValue: 4.9, reviewCount: 88 });
    expect(data.hasOfferCatalog).toEqual({
      '@type': 'OfferCatalog',
      name: 'Leistungen',
      itemListElement: [
        { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Krankengymnastik', url: 'https://example.com/leistungen/kg/' } },
        { '@type': 'Offer', itemOffered: { '@type': 'Product', name: 'Gutschein', description: 'Für alle Leistungen' } },
      ],
    });
    expect((await render(C.LocalBusinessSchema, { name: 'Shop' })).scripts[0].data['@type']).toBe('LocalBusiness');

    config.current.defaultLocalBusiness = { type: 'AutoDealer', name: 'Autohaus', ratingValue: 4.6, reviewCount: 118 };
    const fromDefaults = (await render(C.LocalBusinessSchema, {})).scripts[0].data;
    expect(fromDefaults['@type']).toBe('AutoDealer');
    expect(fromDefaults.aggregateRating).toEqual({ '@type': 'AggregateRating', ratingValue: 4.6, reviewCount: 118 });
    const overridden = (await render(C.LocalBusinessSchema, { type: 'AutoRepair', ratingValue: 4.8, reviewCount: 20 })).scripts[0].data;
    expect(overridden['@type']).toBe('AutoRepair');
    expect(overridden.aggregateRating.reviewCount).toBe(20);
  });

  test('ProfilePage places publishingPrinciples on ProfilePage (not Person) and supports new fields', async () => {
    const data = (await render(C.ProfilePageSchema, {
      name: 'Ada Lovelace',
      url: '/team/ada/',
      jobTitle: 'Engineer',
      worksFor: 'ACME',
      knowsAbout: ['Astro', 'SEO'],
      dateCreated: '2025-01-01',
      dateModified: '2026-01-01',
      publishingPrinciples: '/editorial-policy/',
    })).scripts[0].data;
    expect(data.publishingPrinciples).toBe('https://example.com/editorial-policy/');
    expect(data.mainEntity).not.toHaveProperty('publishingPrinciples');
    expect(data.mainEntity.url).toBe('https://example.com/team/ada/');
    expect(data.dateCreated).toBe('2025-01-01T00:00:00Z');
    expect(data.dateModified).toBe('2026-01-01T00:00:00Z');
  });

  test('WebSite supports alternateName, description, inLanguage, publisher; LocalBusiness supports openingHoursSpecification', async () => {
    const ws = (await render(C.WebSiteSchema, {
      name: 'Example Site',
      alternateName: 'Ex',
      description: 'Desc',
      inLanguage: 'de-DE',
      publisher: { id: 'https://example.com/#org' },
    })).scripts[0].data;
    expect(ws.alternateName).toBe('Ex');
    expect(ws.publisher).toEqual({ '@type': 'Organization', '@id': 'https://example.com/#org' });

    const lb = (await render(C.LocalBusinessSchema, {
      name: 'Shop',
      openingHoursSpecification: [{ dayOfWeek: ['Monday', 'Tuesday'], opens: '09:00', closes: '18:00' }],
    })).scripts[0].data;
    expect(lb.openingHoursSpecification).toEqual([
      { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday'], opens: '09:00', closes: '18:00' },
    ]);
  });

  test('Article supports structured multi-authors, multiple imageUrls, and speakable', async () => {
    const { authorName: _, ...baseArticle } = article;
    const data = (await render(C.ArticleSchema, {
      ...baseArticle,
      authors: [
        { name: 'Ada', url: '/team/ada/', jobTitle: 'Lead' },
        { name: 'Bob', sameAs: ['https://example.org/bob'] },
      ],
      imageUrl: ['/img-16x9.jpg', '/img-1x1.jpg'],
      speakable: ['h1', '.summary'],
    })).scripts[0].data;
    expect(data.author).toEqual([
      { '@type': 'Person', name: 'Ada', url: 'https://example.com/team/ada/', jobTitle: 'Lead' },
      { '@type': 'Person', name: 'Bob', sameAs: ['https://example.org/bob'] },
    ]);
    expect(data.image).toEqual(['https://example.com/img-16x9.jpg', 'https://example.com/img-1x1.jpg']);
    expect(data.speakable).toEqual({ '@type': 'SpeakableSpecification', cssSelector: ['h1', '.summary'] });
  });

  test('Article rejects a publisher id without a publisher name', async () => {
    await expect(render(C.ArticleSchema, { ...article, publisherId: '#org' })).rejects.toThrow(/publisherId/);
  });

  test('Article rejects a publisher logo without a publisher name', async () => {
    await expect(render(C.ArticleSchema, { ...article, publisherLogo: '/logo.png' })).rejects.toThrow(/publisherLogo/);
  });

  test('Organization requires a name and never emits an empty logo', async () => {
    await expect(render(C.OrganizationSchema, {})).rejects.toThrow(/Missing organization name/);
    const { scripts } = await render(C.OrganizationSchema, { name: 'ACME' });
    expect(scripts[0].data).not.toHaveProperty('logo');
    expect(scripts[0].data.url).toBe('https://example.com');
  });

  test('LocalBusiness requires a name (prop or default)', async () => {
    await expect(render(C.LocalBusinessSchema, {})).rejects.toThrow(/Missing business name/);
    config.current.defaultLocalBusiness = { name: 'Default Shop', telephone: '+49 30 1' };
    const { scripts } = await render(C.LocalBusinessSchema, {});
    expect(scripts[0].data).toMatchObject({ name: 'Default Shop', telephone: '+49 30 1' });
  });

  test('JobPosting does not invent employmentType and requires a hiring organization', async () => {
    const { scripts } = await render(C.JobPostingSchema, job);
    expect(scripts[0].data).not.toHaveProperty('employmentType');
    const { hiringOrganizationName: _, ...withoutOrg } = job;
    await expect(render(C.JobPostingSchema, withoutOrg)).rejects.toThrow(/Missing hiring organization/);
  });

  test('SoftwareApp does not invent operatingSystem or applicationCategory', async () => {
    const { scripts } = await render(C.SoftwareAppSchema, { name: 'App' });
    expect(scripts[0].data).not.toHaveProperty('operatingSystem');
    expect(scripts[0].data).not.toHaveProperty('applicationCategory');
  });

  test('Event keeps a price of 0 (free event)', async () => {
    const { scripts } = await render(C.EventSchema, { ...event, price: 0, priceCurrency: 'EUR' });
    expect(scripts[0].data.offers).toMatchObject({ price: 0, priceCurrency: 'EUR', url: 'https://example.com/blog/post/' });
  });

  test('Event offers carry validFrom and a performer can be an Organization', async () => {
    const { scripts } = await render(C.EventSchema, {
      ...event, price: 0, priceCurrency: 'EUR', validFrom: '2026-01-01T00:00:00+01:00',
      performer: { name: 'Club', type: 'Organization' },
    });
    expect(scripts[0].data.offers.validFrom).toBe('2026-01-01T00:00:00+01:00');
    expect(scripts[0].data.performer).toMatchObject({ '@type': 'Organization', name: 'Club' });
  });

  test('Product keeps a rating of 0', async () => {
    const { scripts } = await render(C.ProductSchema, { ...product, ratingValue: 0, reviewCount: 1 });
    expect(scripts[0].data.aggregateRating).toMatchObject({ ratingValue: 0, reviewCount: 1 });
  });
});

describe('event locations', () => {
  const stream = 'https://stream.example.org/live';
  const online = { name: 'Webinar', startDate: '2026-05-01T18:00:00+02:00', attendanceMode: 'Online', onlineUrl: stream };

  test('offline events have a Place', async () => {
    const { scripts } = await render(C.EventSchema, event);
    expect(scripts[0].data.location).toEqual({
      '@type': 'Place',
      name: 'Hall',
      address: { '@type': 'PostalAddress', ...address },
    });
    expect(scripts[0].data.eventAttendanceMode).toBe('https://schema.org/OfflineEventAttendanceMode');
  });

  test('online events have a VirtualLocation and no invented address', async () => {
    const { scripts } = await render(C.EventSchema, online);
    expect(scripts[0].data.location).toEqual({ '@type': 'VirtualLocation', url: stream });
    expect(scripts[0].data.eventAttendanceMode).toBe('https://schema.org/OnlineEventAttendanceMode');
  });

  test('mixed events have both', async () => {
    const { scripts } = await render(C.EventSchema, { ...event, attendanceMode: 'Mixed', onlineUrl: stream });
    expect(scripts[0].data.location.map((l: any) => l['@type'])).toEqual(['Place', 'VirtualLocation']);
    expect(scripts[0].data.location[1]).toEqual({ '@type': 'VirtualLocation', url: stream });
    expect(scripts[0].data.eventAttendanceMode).toBe('https://schema.org/MixedEventAttendanceMode');
  });

  test.each([
    ['online event with a venue', { ...online, locationName: 'Hall', locationAddress: address }, /locationName[\s\S]*Not allowed for Online events/],
    ['online event without onlineUrl', { ...online, onlineUrl: undefined }, /onlineUrl[\s\S]*Required for Online events|Required for Online events[\s\S]*onlineUrl/],
    ['offline event with onlineUrl', { ...event, onlineUrl: stream }, /onlineUrl/],
    ['offline event without venue', { name: 'Meetup', startDate: '2026-05-01' }, /locationName/],
    ['mixed event without venue', { ...online, attendanceMode: 'Mixed' }, /locationAddress/],
    ['mixed event without onlineUrl', { ...event, attendanceMode: 'Mixed' }, /onlineUrl/],
    ['stream URL that is not http(s)', { ...online, onlineUrl: 'rtmp://stream.example.org/live' }, /onlineUrl/],
  ])('rejects %s', async (_label, props, message) => {
    await expect(render(C.EventSchema, props)).rejects.toThrow(message);
  });
});

describe('invalid data fails the build', () => {
  const invalid: Array<[string, any, Record<string, unknown>, RegExp]> = [
    ['non-ISO date', C.ArticleSchema, { ...article, datePublished: '01.02.2026' }, /datePublished/],
    ['empty title', C.ArticleSchema, { ...article, title: '   ' }, /title/],
    ['image details without image', C.ArticleSchema, { ...article, imageWidth: 800 }, /imageWidth/],
    ['author URL with several authors', C.ArticleSchema, { ...article, authorName: ['A', 'B'], authorUrl: '/a' }, /authorUrl/],
    ['modified before published', C.ArticleSchema, { ...article, dateModified: '2025-12-31' }, /dateModified/],
    ['relative URL without leading slash', C.ArticleSchema, { ...article, imageUrl: 'img.jpg' }, /imageUrl/],
    ['javascript: URL', C.EventSchema, { ...event, url: 'javascript:alert(1)' }, /url/],
    ['lower-case currency', C.EventSchema, { ...event, price: 10, priceCurrency: 'eur' }, /priceCurrency/],
    ['price without currency', C.EventSchema, { ...event, price: 10 }, /priceCurrency/],
    ['end before start', C.EventSchema, { ...event, endDate: '2026-04-30' }, /endDate/],
    ['offers and price together', C.ProductSchema, { ...product, offers: { price: 1 }, price: 1, priceCurrency: 'EUR' }, /offers/],
    ['availability without price', C.ProductSchema, { ...product, availability: 'InStock' }, /availability/],
    ['rating without review count', C.RecipeSchema, { ...recipe, ratingValue: 4 }, /reviewCount/],
    ['non-ISO duration', C.RecipeSchema, { ...recipe, prepTime: '30 min' }, /prepTime/],
    ['salary without unit', C.JobPostingSchema, { ...job, baseSalary: { value: 50000, currency: 'EUR' } }, /unit/],
    ['remote job without applicant location', C.JobPostingSchema, { ...job, jobLocation: undefined, jobLocationType: 'TELECOMMUTE' }, /applicantLocationRequirements/],
    ['video without content or embed URL', C.VideoSchema, { ...video, embedUrl: undefined }, /contentUrl/],
    ['opening hours in free text', C.LocalBusinessSchema, { name: 'Shop', openingHours: ['weekdays'] }, /openingHours/],
    ['business type that is not in schema.org', C.LocalBusinessSchema, { name: 'Shop', type: 'WebDesignCompany' }, /type/],
    ['rating without review count', C.LocalBusinessSchema, { name: 'Shop', ratingValue: 4.5 }, /reviewCount/],
    ['empty offer catalog', C.LocalBusinessSchema, { name: 'Shop', offerCatalog: { name: 'Leistungen', items: [] } }, /items/],
    ['area served with an unknown type', C.LocalBusinessSchema, { name: 'Shop', areaServed: { type: 'Town', name: 'Rostock' } }, /areaServed/],
    ['founder without id or url', C.LocalBusinessSchema, { name: 'Shop', founder: { name: 'Jane' } }, /"id" or "url"/],
    ['empty FAQ', C.FAQSchema, { questions: [] }, /questions/],
    ['breadcrumb without name', C.BreadcrumbSchema, { items: [{ url: '/' }] }, /name/],
    ['unknown nested key', C.EventSchema, { ...event, organizer: { name: 'O', website: 'https://o.example' } }, /website/],
  ];

  test.each(invalid)('%s', async (_label, component, props, message) => {
    await expect(render(component, props)).rejects.toThrow(message);
  });

  test('Schema requires an @type', async () => {
    await expect(render(C.Schema, { item: { name: 'x' } })).rejects.toThrow(/@type/);
  });

  test('Schema rejects sitemap hints that disagree between item and props', async () => {
    await expect(render(C.Schema, { item: { '@type': 'Thing', changefreq: 'daily' }, changefreq: 'weekly' }))
      .rejects.toThrow(/Conflicting sitemap changefreq/);
  });
});

describe('breadcrumbs need two entries', () => {
  test('one entry renders nothing', async () => {
    expect((await render(C.BreadcrumbSchema, { items: [{ name: 'Home', url: '/' }] })).scripts).toEqual([]);
    expect((await render(C.AutoBreadcrumbSchema, {}, {}, '/')).scripts).toEqual([]);
    expect((await render(C.AutoBreadcrumbSchema, { ignoreSegments: ['blog', 'post'] })).scripts).toEqual([]);
  });

  test('the home page gets a trail once an entry is added', async () => {
    const { scripts } = await render(C.AutoBreadcrumbSchema, { appendBreadcrumbs: [{ name: 'News', url: '/news/' }] }, {}, '/');
    expect(scripts[0].data.itemListElement).toHaveLength(2);
  });
});

describe('AutoBreadcrumbSchema id', () => {
  test('is output as @id so other nodes can reference the trail', async () => {
    const withId = (await render(C.AutoBreadcrumbSchema, { id: 'https://example.com/blog/post/#breadcrumb' })).scripts[0].data;
    expect(withId['@id']).toBe('https://example.com/blog/post/#breadcrumb');
    expect((await render(C.AutoBreadcrumbSchema, {})).scripts[0].data).not.toHaveProperty('@id');
  });
});

describe('logo dimensions', () => {
  test('LocalBusiness and Organization output width and height with the logo', async () => {
    const lb = (await render(C.LocalBusinessSchema, { name: 'Shop', address, logoUrl: 'https://example.com/logo.png', logoWidth: 600, logoHeight: 60 })).scripts[0].data;
    expect(lb.logo).toEqual({ '@type': 'ImageObject', url: 'https://example.com/logo.png', width: 600, height: 60 });
    const org = (await render(C.OrganizationSchema, { name: 'ACME', logoUrl: 'https://example.com/logo.png', logoWidth: 600 })).scripts[0].data;
    expect(org.logo).toEqual({ '@type': 'ImageObject', url: 'https://example.com/logo.png', width: 600 });
  });

  test('the defaults of defaultLocalBusiness supply them', async () => {
    config.current.defaultLocalBusiness = { name: 'Shop', address, logoUrl: 'https://example.com/logo.png', logoWidth: 600, logoHeight: 60 };
    const lb = (await render(C.LocalBusinessSchema, {})).scripts[0].data;
    expect(lb.logo).toMatchObject({ width: 600, height: 60 });
  });

  test('a size must be a positive whole number', async () => {
    await expect(render(C.LocalBusinessSchema, { name: 'Shop', address, logoUrl: '/l.png', logoWidth: 0 })).rejects.toThrow(/logoWidth/);
  });
});

describe('AutoBreadcrumbSchema', () => {
  test('leaves ".html" out of names, labels and ignored segments, not out of URLs', async () => {
    const last = async (props = {}) => (await render(C.AutoBreadcrumbSchema, props, {}, '/blog/hello-astro.html')).scripts[0].data.itemListElement.at(-1);
    expect(await last()).toMatchObject({ name: 'Hello Astro', item: 'https://example.com/blog/hello-astro.html' });
    expect((await last({ labels: { 'hello-astro': 'Hi' } })).name).toBe('Hi');
    expect((await last({ labels: { 'hello-astro.html': 'Hi' } })).name).toBe('Hi');
    expect((await last({ ignoreSegments: ['hello-astro'] })).name).toBe('Blog');
  });

  test('"index.html" adds no entry', async () => {
    expect((await render(C.AutoBreadcrumbSchema, {}, {}, '/index.html')).scripts).toHaveLength(0);
    const { scripts } = await render(C.AutoBreadcrumbSchema, {}, {}, '/blog/index.html');
    expect(scripts[0].data.itemListElement.map((entry: any) => entry.name)).toEqual(['Home', 'Blog']);
  });

  test('names segments that are also Object.prototype properties', async () => {
    const { scripts } = await render(C.AutoBreadcrumbSchema, {}, {}, '/docs/constructor/');
    expect(scripts[0].data.itemListElement.map((entry: any) => entry.name)).toEqual(['Home', 'Docs', 'Constructor']);
  });

  test('decodes segments for names and labels, keeps them encoded in URLs', async () => {
    const names = async (props: Record<string, unknown>) => {
      const { scripts } = await render(C.AutoBreadcrumbSchema, props, {}, '/%C3%BCber-uns/team/');
      return scripts[0].data.itemListElement.map((el: any) => [el.name, el.item]);
    };
    expect(await names({})).toEqual([
      ['Home', 'https://example.com/'],
      ['Über Uns', 'https://example.com/%C3%BCber-uns'],
      ['Team', 'https://example.com/%C3%BCber-uns/team'],
    ]);
    expect((await names({ labels: { 'über-uns': 'Über uns' } }))[1][0]).toBe('Über uns');
    expect(await names({ ignoreSegments: ['über-uns'] })).toHaveLength(2);
  });
});

describe('date-times', () => {
  test('completes dates with the configured time zone', async () => {
    config.current.timeZone = 'Europe/Berlin';
    const { scripts } = await render(C.ProfilePageSchema, { name: 'Ada', dateModified: '2026-11-15' });
    expect(scripts[0].data.dateModified).toBe('2026-11-15T00:00:00+01:00');
  });

  test('passes full date-times unchanged', async () => {
    const { scripts } = await render(C.ArticleSchema, { ...article, datePublished: '2026-01-01T10:00:00-05:00' });
    expect(scripts[0].data.datePublished).toBe('2026-01-01T10:00:00-05:00');
  });

  test('accepts a date-time with offset but without seconds', async () => {
    const { scripts } = await render(C.VideoSchema, { ...video, uploadDate: '2026-01-01T10:00+01:00' });
    expect(scripts[0].data.uploadDate).toBe('2026-01-01T10:00+01:00');
  });

  test('keeps an all-day event as a date', async () => {
    const { scripts } = await render(C.EventSchema, { ...event, startDate: '2026-12-24' });
    expect(scripts[0].data.startDate).toBe('2026-12-24');
  });

  test('a Date in hand-written JSON-LD is output as an ISO string, also in nested nodes', async () => {
    const date = new Date('2026-11-15T10:00:00Z');
    const { scripts } = await render(C.Schema, { item: { '@type': 'Event', name: 'X', startDate: date, offers: { '@type': 'Offer', validFrom: date } } });
    expect(scripts[0].data.startDate).toBe('2026-11-15T10:00:00.000Z');
    expect(scripts[0].data.offers.validFrom).toBe('2026-11-15T10:00:00.000Z');
  });

  test('completes hand-written JSON-LD too', async () => {
    const { scripts } = await render(C.Schema, { item: { '@type': 'Review', datePublished: '2026-11-15T10:00' } });
    expect(scripts[0].data.datePublished).toBe('2026-11-15T10:00:00Z');
  });

  test.each([
    ['an impossible day', { ...article, datePublished: '2026-02-30' }],
    ['a German date', { ...article, datePublished: '15.11.2026' }],
  ])('rejects %s', async (_label, props) => {
    await expect(render(C.ArticleSchema, props)).rejects.toThrow(/datePublished/);
  });
});

describe('union errors name the branch', () => {
  test('a service offer with a currency but no price says so at its path', async () => {
    await expect(render(C.ServiceSchema, { name: 'S', offers: { priceCurrency: 'EUR' } })).rejects.toThrow(/Required when "priceCurrency" is set\s+→ at offers\.price/);
  });

  test('a list of offers reports the failing entry', async () => {
    await expect(render(C.ServiceSchema, { name: 'S', offers: [{ price: 1 }, { priceCurrency: 'EUR' }] })).rejects.toThrow(/at offers\[1\]\.price/);
  });
});

describe('context notes', () => {
  const note = (feature: string) =>
    nodeFindings({
      index: 0, id: null, types: ['X'], vocab_issues: [],
      assessments: [{ schema_type: 'X', feature, availability: 'context_dependent', missing_required: ['p'], missing_recommended: [] }],
    } as any).required[0].message;

  test('a list names the carousel, a product the merchant listing', () => {
    expect(note('item_list')).toMatch(/applies if the list is shown as a carousel/);
    expect(note('merchant_listing')).toMatch(/applies if the page is a merchant listing/);
    expect(note('something_else')).toMatch(/applies if the page matches the feature/);
  });
});
