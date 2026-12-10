import { beforeEach, describe, expect, test, vi } from 'vitest';
import * as C from '../src/components/index.ts';
import { buildArticle } from '../src/builders/article.ts';
import { articleZodSchema, structuredDataOptionsSchema } from '../src/zod.ts';
import { render } from './helpers.ts';

const config = vi.hoisted(() => ({ current: {} as Record<string, any> }));
vi.mock('virtual:astro-structured-data/config', () => ({ getGlobalConfig: () => config.current }));

beforeEach(() => {
  config.current = { siteUrl: 'https://example.com', useGraph: false, generateMeta: false };
});

const person = { type: 'Person', id: 'https://example.com/ada/#person' };
const org = { id: 'https://example.com/#organization' };

const article = { title: 'Title', description: 'Description', datePublished: '2026-01-01' };
const recipe = { name: 'Cake', description: 'Tasty', imageUrl: '/cake.jpg', authorName: 'Ada', ingredients: ['Flour'], instructions: ['Bake'] };
const video = { name: 'Clip', description: 'A clip', thumbnailUrl: '/thumb.jpg', uploadDate: '2026-01-01', embedUrl: 'https://www.youtube.com/embed/x' };
const collection = { name: 'Shop', description: 'All', products: [{ name: 'P', url: '/p' }] };
const event = {
  name: 'Meetup', startDate: '2026-05-01T18:00:00+02:00', locationName: 'Hall',
  locationAddress: { streetAddress: 'Hauptstraße 1', addressLocality: 'Berlin', postalCode: '10115', addressCountry: 'DE' },
};

// Which component accepts which reference prop (and the @type a reference gets by default).
const matrix: Array<[string, any, Record<string, unknown>, Record<string, string>]> = [
  ['ArticleSchema', C.ArticleSchema, { ...article, authorName: 'Ada' }, { publisher: 'Organization', creator: 'Person', about: 'Thing', isPartOf: 'BlogPosting' }],
  ['WebPageSchema', C.WebPageSchema, { title: 'Page' }, { mainEntity: 'Thing', about: 'Thing', creator: 'Person', isPartOf: 'WebSite' }],
  ['RecipeSchema', C.RecipeSchema, recipe, { about: 'Thing', creator: 'Person', publisher: 'Organization' }],
  ['VideoSchema', C.VideoSchema, video, { about: 'Thing', author: 'Person', creator: 'Person' }],
  ['SoftwareAppSchema', C.SoftwareAppSchema, { name: 'App' }, { about: 'Thing', author: 'Person', creator: 'Person', publisher: 'Organization' }],
  ['CollectionPageSchema', C.CollectionPageSchema, collection, { about: 'Thing', creator: 'Person', publisher: 'Organization' }],
  ['ProfilePageSchema', C.ProfilePageSchema, { name: 'Ada' }, { isPartOf: 'WebSite', about: 'Thing' }],
  ['EventSchema', C.EventSchema, event, { about: 'Thing' }],
  ['OrganizationSchema', C.OrganizationSchema, { name: 'ACME' }, { founder: 'Person' }],
];

describe('reference props', () => {
  describe.each(matrix)('%s', (_name, component, minimal, props) => {
    test.each(Object.entries(props))('%s: a reference by id becomes an @id link with the default type', async (prop, defaultType) => {
      const { scripts } = await render(component, { ...minimal, [prop]: { id: 'https://example.com/x/#node' } });
      // ProfilePage / Article keep the property on the page node itself.
      expect(scripts[0].data[prop]).toEqual({ '@type': defaultType, '@id': 'https://example.com/x/#node' });
    });

    test.each(Object.keys(props).filter((prop) => prop !== 'publisher'))('%s: several references stay an array and the type can be overridden', async (prop) => {
      const { scripts } = await render(component, {
        ...minimal,
        [prop]: [{ type: 'Thing', id: '#a' }, { id: '#b', name: 'B' }],
      });
      expect(scripts[0].data[prop]).toHaveLength(2);
      expect(scripts[0].data[prop][0]).toEqual({ '@type': 'Thing', '@id': '#a' });
      expect(scripts[0].data[prop][1]['@id']).toBe('#b');
      expect(scripts[0].data[prop][1].name).toBe('B');
    });

    test.each(Object.keys(props))('%s: a reference needs an id or a url', async (prop) => {
      await expect(render(component, { ...minimal, [prop]: { name: 'x' } })).rejects.toThrow(/"id" or "url"/);
    });
  });

  test('a page reference to a person uses the page URL as url-only reference', async () => {
    const { scripts } = await render(C.WebPageSchema, { title: 'Page', mainEntity: { url: 'https://example.com/x/' } });
    expect(scripts[0].data.mainEntity).toEqual({ '@type': 'Thing', url: 'https://example.com/x/' });
  });
});

describe('ArticleSchema author and publisher references', () => {
  test('author as reference replaces authorName', async () => {
    const { scripts } = await render(C.ArticleSchema, { ...article, author: person });
    expect(scripts[0].data.author).toEqual({ '@type': 'Person', '@id': person.id });
  });

  test('author as reference, publisher as reference, publisher wins over the default publisher', async () => {
    config.current = { siteUrl: 'https://example.com', defaultArticlePublisher: { name: 'Default', id: '#default' } };
    const { scripts } = await render(C.ArticleSchema, { ...article, author: person, publisher: org });
    expect(scripts[0].data.publisher).toEqual({ '@type': 'Organization', '@id': org.id });
  });

  test('buildArticle outputs creator next to author', () => {
    const props = articleZodSchema.parse({ ...article, author: person, creator: person });
    const built = buildArticle(props, { url: 'https://example.com/a/', page: '/a/', config: structuredDataOptionsSchema.parse({}) });
    expect(built.creator).toEqual({ '@type': 'Person', '@id': person.id });
  });

  test('the existing author and publisher props keep working', async () => {
    const { scripts } = await render(C.ArticleSchema, {
      ...article, authorName: 'Ada', authorId: '#ada', publisherName: 'Pub', publisherId: '#pub',
    });
    expect(scripts[0].data.author).toEqual({ '@type': 'Person', name: 'Ada', '@id': '#ada' });
    expect(scripts[0].data.publisher).toEqual({ '@type': 'Organization', name: 'Pub', '@id': '#pub' });
  });

  const invalid: Array<[string, Record<string, unknown>, RegExp]> = [
    ['author and authorName', { author: person, authorName: 'Ada' }, /Use only one of "authorName", "authors", "author"/],
    ['author and authors', { author: person, authors: [{ name: 'Ada' }] }, /Use only one of/],
    ['neither author, authorName nor authors', {}, /One of "authorName", "authors" or "author" is required/],
    ['publisher and publisherName', { authorName: 'Ada', publisher: org, publisherName: 'Pub' }, /Use only one of "publisher", "publisherName"/],
    ['publisher and publisherId', { authorName: 'Ada', publisher: org, publisherId: '#p' }, /Use only one of "publisher"/],
    ['publisher and publisherLogo', { authorName: 'Ada', publisher: org, publisherLogo: '/l.png' }, /Use only one of "publisher"/],
  ];
  test.each(invalid)('%s fail', async (_label, props, message) => {
    await expect(render(C.ArticleSchema, { ...article, ...props })).rejects.toThrow(message);
  });

  test('a publisher reference counts as the recommended publisher', async () => {
    const { validateRecommended } = await import('../src/zod.ts');
    expect(validateRecommended('BlogPosting', { ...article, publisher: org }).map((w) => w.field)).not.toContain('publisherName');
  });
});

describe('PersonSchema', () => {
  const full = {
    id: 'https://example.com/ada/#person',
    name: 'Ada Lovelace',
    url: 'https://example.com/ada/',
    jobTitle: 'Engineer',
    email: 'ada@example.com',
    description: 'Writes programs.',
    worksFor: org,
    knowsAbout: ['Math', 'Engines'],
    address: { addressLocality: 'London', addressRegion: 'England', addressCountry: 'GB' },
    sameAs: ['https://github.com/ada'],
    imageUrl: '/ada.jpg',
  };

  test('outputs every field, worksFor as @id link and a coarse address', async () => {
    const locals: Record<string, any> = {};
    const { scripts } = await render(C.PersonSchema, full, locals);
    expect(scripts[0].data).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Person',
      '@id': full.id,
      name: 'Ada Lovelace',
      url: full.url,
      jobTitle: 'Engineer',
      email: 'ada@example.com',
      description: 'Writes programs.',
      image: 'https://example.com/ada.jpg',
      worksFor: { '@type': 'Organization', '@id': org.id },
      knowsAbout: ['Math', 'Engines'],
      address: { '@type': 'PostalAddress', addressLocality: 'London', addressRegion: 'England', addressCountry: 'GB' },
      sameAs: ['https://github.com/ada'],
    });
    expect(locals.structuredDataGraph).toHaveLength(1);
  });

  test('only the name is required', async () => {
    const { scripts } = await render(C.PersonSchema, { name: 'Ada' });
    expect(scripts[0].data).toEqual({ '@context': 'https://schema.org', '@type': 'Person', name: 'Ada' });
  });

  const invalid: Array<[string, Record<string, unknown>, RegExp]> = [
    ['missing name', { name: undefined }, /name/],
    ['invalid email', { name: 'Ada', email: 'nope' }, /email/],
    ['worksFor without id or url', { name: 'Ada', worksFor: { name: 'ACME' } }, /"id" or "url"/],
    ['address without country', { name: 'Ada', address: { addressLocality: 'London' } }, /addressCountry/],
    ['empty sameAs', { name: 'Ada', sameAs: [] }, /sameAs/],
    ['relative sameAs', { name: 'Ada', sameAs: ['/ada'] }, /sameAs/],
    ['empty knowsAbout', { name: 'Ada', knowsAbout: [] }, /knowsAbout/],
  ];
  test.each(invalid)('%s fails the build', async (_label, props, message) => {
    await expect(render(C.PersonSchema, props)).rejects.toThrow(message);
  });
});

describe('ServiceSchema', () => {
  const full = {
    id: 'https://example.com/web/#service',
    name: 'Web development',
    description: 'Websites for companies.',
    url: 'https://example.com/web/',
    serviceType: 'Web development',
    provider: org,
    mainEntityOfPage: { id: 'https://example.com/web/' },
    areaServed: [{ type: 'City', name: 'Rostock' }, { type: 'State', name: 'Mecklenburg-Vorpommern' }, 'Germany'],
    audience: { audienceType: 'Craftsmen' },
    offers: {
      price: '1500',
      priceCurrency: 'EUR',
      priceSpecification: { minPrice: '1500', maxPrice: '4000', priceCurrency: 'EUR', valueAddedTaxIncluded: false },
    },
  };

  test('outputs the service with references, areas, audience and a price range offer', async () => {
    const locals: Record<string, any> = {};
    const { scripts } = await render(C.ServiceSchema, full, locals);
    expect(scripts[0].data).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Service',
      '@id': full.id,
      name: 'Web development',
      description: 'Websites for companies.',
      serviceType: 'Web development',
      url: full.url,
      mainEntityOfPage: { '@type': 'WebPage', '@id': 'https://example.com/web/' },
      provider: { '@type': 'Organization', '@id': org.id },
      areaServed: [
        { '@type': 'City', name: 'Rostock' },
        { '@type': 'State', name: 'Mecklenburg-Vorpommern' },
        'Germany',
      ],
      audience: { '@type': 'Audience', audienceType: 'Craftsmen' },
      offers: {
        '@type': 'Offer',
        price: '1500',
        priceCurrency: 'EUR',
        priceSpecification: {
          '@type': 'PriceSpecification',
          minPrice: '1500',
          maxPrice: '4000',
          priceCurrency: 'EUR',
          valueAddedTaxIncluded: false,
        },
      },
    });
    expect(locals.structuredDataGraph.map((item: any) => item['@type'])).toEqual(['Service']);
  });

  test('offers and audiences may be arrays; an offer without a price is allowed', async () => {
    const { scripts } = await render(C.ServiceSchema, {
      name: 'Audit',
      audience: [{ audienceType: 'A' }, { audienceType: 'B' }],
      offers: [{ url: '/audit/' }, { price: 0, priceCurrency: 'EUR' }],
    });
    expect(scripts[0].data.audience).toHaveLength(2);
    expect(scripts[0].data.offers).toEqual([
      { '@type': 'Offer', url: 'https://example.com/audit/' },
      { '@type': 'Offer', price: 0, priceCurrency: 'EUR' },
    ]);
  });

  test('only the name is required', async () => {
    const { scripts } = await render(C.ServiceSchema, { name: 'Audit' });
    expect(scripts[0].data).toEqual({ '@context': 'https://schema.org', '@type': 'Service', name: 'Audit' });
  });

  const invalid: Array<[string, Record<string, unknown>, RegExp]> = [
    ['missing name', {}, /name/],
    ['relative url', { name: 'S', url: '/s/' }, /url/],
    ['provider without id or url', { name: 'S', provider: { name: 'ACME' } }, /"id" or "url"/],
    ['area with an unknown type', { name: 'S', areaServed: { type: 'Town', name: 'Rostock' } }, /areaServed/],
    ['audience without audienceType', { name: 'S', audience: { name: 'x' } }, /audience/],
    ['offer price without currency', { name: 'S', offers: { price: 10 } }, /offers/],
    ['price specification without a price', { name: 'S', offers: { priceSpecification: { priceCurrency: 'EUR' } } }, /offers/],
    ['price and minPrice together', { name: 'S', offers: { priceSpecification: { price: 1, minPrice: 1, priceCurrency: 'EUR' } } }, /offers/],
    ['maxPrice with a fixed price', { name: 'S', offers: { priceSpecification: { price: 1, maxPrice: 2, priceCurrency: 'EUR' } } }, /offers/],
    ['minPrice above maxPrice', { name: 'S', offers: { priceSpecification: { minPrice: 5, maxPrice: 2, priceCurrency: 'EUR' } } }, /offers/],
    ['lower-case currency', { name: 'S', offers: { price: 1, priceCurrency: 'eur' } }, /offers/],
  ];
  test.each(invalid)('%s fails the build', async (_label, props, message) => {
    await expect(render(C.ServiceSchema, props)).rejects.toThrow(message);
  });
});

describe('LocalBusinessSchema as organization and local business in one node', () => {
  const props = {
    type: 'ProfessionalService',
    id: 'https://example.com/#organization',
    name: 'ACME',
    alternateName: ['ACME Software', 'ACME GmbH'],
    legalName: 'ACME GmbH',
    logoUrl: 'https://example.com/logo.png',
    vatID: 'DE123456789',
    taxID: '12/345/67890',
    knowsAbout: ['Astro', 'SEO'],
    contactPoint: [{ contactType: 'customer service', telephone: '+49 381 1', availableLanguage: ['de', 'en'] }],
  };

  test('outputs the identity fields of an organization', async () => {
    const { scripts } = await render(C.LocalBusinessSchema, props);
    expect(scripts[0].data).toMatchObject({
      '@type': 'ProfessionalService',
      '@id': 'https://example.com/#organization',
      alternateName: ['ACME Software', 'ACME GmbH'],
      legalName: 'ACME GmbH',
      logo: { '@type': 'ImageObject', url: 'https://example.com/logo.png' },
      vatID: 'DE123456789',
      taxID: '12/345/67890',
      knowsAbout: ['Astro', 'SEO'],
      contactPoint: [{ '@type': 'ContactPoint', contactType: 'customer service', telephone: '+49 381 1', availableLanguage: ['de', 'en'] }],
    });
  });

  test('a single contact point stays an object', async () => {
    const { scripts } = await render(C.LocalBusinessSchema, { name: 'ACME', contactPoint: { contactType: 'sales', email: 'sales@example.com' } });
    expect(scripts[0].data.contactPoint).toEqual({ '@type': 'ContactPoint', contactType: 'sales', email: 'sales@example.com' });
  });

  test('defaultLocalBusiness fills the identity fields too, props win', async () => {
    config.current = { siteUrl: 'https://example.com', defaultLocalBusiness: { name: 'ACME', legalName: 'ACME GmbH', vatID: 'DE1', knowsAbout: 'SEO' } };
    const { scripts } = await render(C.LocalBusinessSchema, { vatID: 'DE2' });
    expect(scripts[0].data).toMatchObject({ name: 'ACME', legalName: 'ACME GmbH', vatID: 'DE2', knowsAbout: 'SEO' });
  });

  test('the integration option accepts the identity fields', () => {
    expect(structuredDataOptionsSchema.safeParse({ defaultLocalBusiness: { name: 'ACME', legalName: 'ACME GmbH', logoUrl: '/logo.png' } }).success).toBe(true);
  });

  const invalid: Array<[string, Record<string, unknown>, RegExp]> = [
    ['relative logo without leading slash', { logoUrl: 'logo.png' }, /logoUrl/],
    ['empty legal name', { legalName: ' ' }, /legalName/],
    ['empty knowsAbout list', { knowsAbout: [] }, /knowsAbout/],
    ['contact point without contactType', { contactPoint: { telephone: '1' } }, /contactPoint/],
    ['contact point with an invalid email', { contactPoint: { contactType: 'x', email: 'nope' } }, /contactPoint/],
  ];
  test.each(invalid)('%s fails the build', async (_label, extra, message) => {
    await expect(render(C.LocalBusinessSchema, { name: 'ACME', ...extra })).rejects.toThrow(message);
  });
});

describe('OrganizationSchema', () => {
  test('keeps its logo and contact point output', async () => {
    const { scripts } = await render(C.OrganizationSchema, {
      name: 'ACME', logoUrl: '/logo.png', contactPoint: { contactType: 'sales', telephone: '1' },
    });
    expect(scripts[0].data.logo).toEqual({ '@type': 'ImageObject', url: 'https://example.com/logo.png' });
    expect(scripts[0].data.contactPoint).toEqual({ '@type': 'ContactPoint', contactType: 'sales', telephone: '1' });
  });
});

describe('WebPageSchema schemaType', () => {
  test.each(['AboutPage', 'ContactPage'])('%s is output as @type', async (schemaType) => {
    const { scripts } = await render(C.WebPageSchema, { title: 'Page', schemaType });
    expect(scripts[0].data['@type']).toBe(schemaType);
  });

  test('the default is WebPage and an unknown type fails', async () => {
    expect((await render(C.WebPageSchema, { title: 'Page' })).scripts[0].data['@type']).toBe('WebPage');
    await expect(render(C.WebPageSchema, { title: 'Page', schemaType: 'Blog' })).rejects.toThrow(/schemaType/);
  });
});
