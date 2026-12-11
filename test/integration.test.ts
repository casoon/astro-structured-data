import { afterEach, expect, test, vi } from 'vitest';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import structuredData from '../src/index.ts';

function setup(options: Parameters<typeof structuredData>[0], site?: string) {
  const args = {
    config: { site },
    addDevToolbarApp: vi.fn(),
    addMiddleware: vi.fn(),
    updateConfig: vi.fn(),
  };
  structuredData(options).hooks['astro:config:setup']!(args as any);
  return args;
}

let dir: string | undefined;
afterEach(async () => {
  if (dir) await rm(dir, { recursive: true, force: true });
  dir = undefined;
});

async function buildDone(html: string, options: Parameters<typeof structuredData>[0] = {}) {
  dir = await mkdtemp(join(tmpdir(), 'structured-data-'));
  await writeFile(join(dir, 'index.html'), html);
  const logger = { warn: vi.fn(), info: vi.fn() };
  await structuredData(options).hooks['astro:build:done']!({ dir: pathToFileURL(`${dir}/`), logger } as any);
  notes = logger.info.mock.calls.map(([message]) => message as string);
  return logger.warn.mock.calls.map(([message]) => message as string);
}

/** Notes (not warnings) of the last `buildDone`. */
let notes: string[] = [];

/** Builds several pages at once; returns the warnings. */
async function buildDonePages(pages: Record<string, string>, options: Parameters<typeof structuredData>[0] = {}) {
  dir = await mkdtemp(join(tmpdir(), 'structured-data-'));
  for (const [name, html] of Object.entries(pages)) await writeFile(join(dir, name), html);
  const logger = { warn: vi.fn(), info: vi.fn() };
  await structuredData(options).hooks['astro:build:done']!({ dir: pathToFileURL(`${dir}/`), logger } as any);
  return logger.warn.mock.calls.map(([message]) => message as string);
}

const jsonLd = (data: unknown) => `<html><head><script type="application/ld+json">${JSON.stringify(data)}</script></head></html>`;

test('rejects unknown options', () => {
  expect(() => structuredData({ useGrpah: true } as any)).toThrow(/Invalid integration options[\s\S]*useGrpah/);
});

test('rejects invalid option values and defaults', () => {
  expect(() => structuredData({ siteUrl: 'ftp://example.com' })).toThrow(/siteUrl/);
  expect(() => structuredData({ twitterSite: 'example' })).toThrow(/twitterSite/);
  expect(() => structuredData({ defaultLocalBusiness: { name: 'Shop', openingHours: ['always'] } })).toThrow(/openingHours/);
  expect(() => structuredData({ defaultLocalBusiness: { name: 'Shop', type: 'WebDesignCompany' } as any })).toThrow(/defaultLocalBusiness/);
  expect(() => structuredData({ defaultLocalBusiness: { name: 'Shop', ratingValue: 4 } })).toThrow(/reviewCount/);
  expect(() => structuredData({ defaultLocalBusiness: { name: 'Shop', unknown: 1 } as any })).toThrow(/defaultLocalBusiness/);
  expect(() => structuredData({ defaultArticlePublisher: { name: '' } })).toThrow(/defaultArticlePublisher/);
});

test('requires a site URL', () => {
  expect(() => setup({})).toThrow(/No siteUrl provided/);
});

test('registers the page middleware before user middleware', () => {
  const { addMiddleware } = setup({}, 'https://example.com');
  expect(addMiddleware).toHaveBeenCalledWith({ entrypoint: expect.any(URL), order: 'pre' });
  expect(String(addMiddleware.mock.calls[0][0].entrypoint)).toMatch(/middleware\.js$/);
});

test('fails the build on invalid JSON-LD', async () => {
  await expect(buildDone('<script type="application/ld+json">{"@type": </script>')).rejects.toThrow(/Invalid JSON-LD in index\.html/);
});

test.each([
  `<script type='application/ld+json'>{</script>`,
  '<script type=application/ld+json>{</script>',
  '<script id="x" TYPE = "Application/LD+JSON" >{</SCRIPT >',
])('finds JSON-LD in any valid attribute spelling: %s', async (html) => {
  await expect(buildDone(html)).rejects.toThrow(/Invalid JSON-LD/);
});

test('ignores other script types', async () => {
  expect(await buildDone('<script type="application/ld+jsonx">{</script><script data-type="application/ld+json">{</script>')).toEqual([]);
});

test('skips JSON-LD inside HTML comments', async () => {
  expect(await buildDone('<!-- <script type="application/ld+json">{ example </script> -->')).toEqual([]);
});

test('ignores JSON-LD markup inside a JavaScript string', async () => {
  const html = `<script>const tpl = '<script type="application/ld+json">' + data + '<\\/script>'; run(tpl);</script>`;
  expect(await buildDone(html)).toEqual([]);
});

test('checks every item of a top-level JSON-LD array', async () => {
  const warnings = await buildDone(jsonLd([{ '@type': 'WebSite', name: 'S' }, { '@type': 'Organization', name: 'ACME' }] as any));
  expect(warnings.join('\n')).toMatch(/Organization is missing recommended field "sameAs"/);
});

test('warns about missing recommended fields from web-checks', async () => {
  const warnings = await buildDone(jsonLd({ '@type': 'ProfilePage', mainEntity: { '@type': 'Person', name: 'Ada' } }));
  expect(warnings.join('\n')).toMatch(/ProfilePage is missing recommended field "dateCreated"/);
  expect(warnings.join('\n')).toMatch(/ProfilePage is missing recommended field "dateModified"/);
});

test('warns about missing required properties once across pages, with the first file', async () => {
  const page = jsonLd({ '@context': 'https://schema.org', '@type': 'Event', name: 'Meetup' });
  const warnings = await buildDonePages({ 'a.html': page, 'b.html': page }, { warnOnMissingRecommended: false });
  const required = warnings.filter((w) => /rich result without/.test(w));
  expect(required.length).toBeGreaterThan(0);
  expect(new Set(required).size).toBe(required.length);
  expect(required.join('\n')).toMatch(/Event: Google shows no event rich result without "startDate" in a\.html/);
});

test('a reference to a node of the same @graph counts as that node', async () => {
  const graph = (mainEntity: object) => jsonLd({
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'ProfilePage', name: 'Ada', mainEntity },
      { '@type': 'Person', '@id': 'https://example.com/#person', name: 'Ada' },
    ],
  } as any);
  const required = (warnings: string[]) => warnings.filter((w) => /rich result without/.test(w)).join('\n');
  expect(required(await buildDone(graph({ '@id': 'https://example.com/#person' }), { warnOnMissingRecommended: false }))).toBe('');
  expect(required(await buildDone(graph({ '@id': 'https://example.com/#nobody' }), { warnOnMissingRecommended: false })))
    .toMatch(/profile page rich result without "mainEntity.name"/);
});

test('an item list entry may carry its URL in the embedded item', async () => {
  const list = (entry: object) => jsonLd({
    '@type': 'ItemList',
    name: 'Code',
    itemListElement: [{ '@type': 'ListItem', position: 1, ...entry }],
  });
  const warnings = (html: string) => buildDone(html, { warnOnMissingRecommended: false });
  expect((await warnings(list({ item: { '@type': 'SoftwareSourceCode', name: 'A', url: 'https://example.com/a' } }))).join('\n')).not.toMatch(/itemListElement\[0\]/);
  expect((await warnings(list({ name: 'no url' }))).join('\n')).toMatch(/itemListElement\[0\]\.url/);
});

test('ratings on the default 1-5 scale get no bestRating or worstRating hint', async () => {
  const product = (ratingValue: number | string) => jsonLd({
    '@type': 'Product', name: 'Gadget',
    aggregateRating: { '@type': 'AggregateRating', ratingValue, reviewCount: 9 },
  });
  expect((await buildDone(product(4.4))).join('\n')).not.toMatch(/bestRating|worstRating/);
  expect((await buildDone(product('60%'))).join('\n')).toMatch(/bestRating/);
});

test('reports vocabulary issues and duplicate types', async () => {
  const org = { '@context': 'https://schema.org', '@type': 'Organization', name: 'ACME', foo: 1 };
  const html = `<script type="application/ld+json">${JSON.stringify(org)}</script><script type="application/ld+json">${JSON.stringify(org)}</script>`;
  const warnings = await buildDone(html, { warnOnMissingRecommended: false });
  expect(warnings.join('\n')).toMatch(/Organization: unknown property "foo"/);
  expect(warnings.join('\n')).toMatch(/Organization appears in 2 separate JSON-LD blocks on one page/);
});

test('notes retired features without warning', async () => {
  const warnings = await buildDone(jsonLd({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: [{ '@type': 'Question', name: 'Q', acceptedAnswer: { '@type': 'Answer', text: 'A' } }] }));
  expect(warnings.join('\n')).not.toMatch(/FAQPage/);
  expect(notes.join('\n')).toMatch(/FAQPage: Google no longer shows a rich result for faq/);
});

test('checks items inside @graph and stays quiet when everything is present', async () => {
  const warnings = await buildDone(jsonLd({
    '@context': 'https://schema.org',
    '@graph': [{ '@type': 'Organization', name: 'ACME', url: 'https://acme.example', logo: 'https://acme.example/logo.png', sameAs: ['https://x.com/acme'], telephone: '1', email: 'a@b.example', address: { '@type': 'PostalAddress', addressCountry: 'DE' } }],
  }));
  expect(warnings).toEqual([]);
});

test.each([
  ['top level', null],
  ['an array', [null, { '@type': 'Organization', name: 'ACME' }]],
  ['a @graph', { '@context': 'https://schema.org', '@graph': [null, { '@type': 'Organization', name: 'ACME' }] }],
])('skips null JSON-LD at %s', async (_, data) => {
  const warnings = await buildDone(jsonLd(data));
  expect(warnings.every((w) => /Organization is missing recommended field/.test(w))).toBe(true);
  expect(warnings.length > 0).toBe(data !== null);
});

test('reports unsupported JSON-LD structures with the file instead of crashing', async () => {
  expect(await buildDone(jsonLd([42, 'text', [{}]]))).toEqual([
    '[structured-data] Unsupported JSON-LD in index.html: expected an object, got number',
    '[structured-data] Unsupported JSON-LD in index.html: expected an object, got string',
    '[structured-data] Unsupported JSON-LD in index.html: expected an object, got array',
  ]);
});

test('can disable the recommended-field warnings but still validates JSON', async () => {
  expect(await buildDone(jsonLd({ '@type': 'Organization', name: 'ACME' }), { warnOnMissingRecommended: false })).toEqual([]);
  await expect(buildDone('<script type="application/ld+json">nope</script>', { warnOnMissingRecommended: false })).rejects.toThrow(/Invalid JSON-LD/);
});

test('rejects an unknown time zone', () => {
  expect(() => structuredData({ timeZone: 'Berlin' })).toThrow(/timeZone/);
  expect(() => structuredData({ timeZone: 'Europe/Berlin' })).not.toThrow();
});

test('warns about date-times without a time zone in the built pages', async () => {
  const warnings = await buildDone(jsonLd({ '@context': 'https://schema.org', '@type': 'ProfilePage', dateModified: '2026-11-15', mainEntity: { '@type': 'Person', name: 'Ada' } }), { warnOnMissingRecommended: false });
  expect(warnings).toEqual([expect.stringMatching(/ProfilePage "dateModified" in index\.html has no time or time zone: "2026-11-15"/)]);
});

test('rejects an unknown siteProfile', () => {
  expect(() => structuredData({ siteProfile: 'webshop' as any })).toThrow(/siteProfile/);
  expect(() => structuredData({ siteProfile: { type: 'shop', ignore: [''] } })).toThrow(/siteProfile/);
  expect(() => structuredData({ siteProfile: { type: 'nope' as any } })).toThrow(/siteProfile/);
  expect(() => structuredData({ siteProfile: { type: 'company', ignore: ['Person'] } })).not.toThrow();
});

test('siteProfile hints at types missing from every page', async () => {
  const org = jsonLd({ '@context': 'https://schema.org', '@type': 'Organization', name: 'ACME' });
  const site = jsonLd({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'ACME', url: 'https://acme.example' });
  const warnings = (await buildDonePages({ 'a.html': org, 'b.html': site }, { siteProfile: 'company', warnOnMissingRecommended: false }))
    .filter((w) => w.includes('siteProfile'));
  expect(warnings.some((w) => /no Service or Product on any page/.test(w))).toBe(true);
  expect(warnings.some((w) => /no ContactPage/.test(w))).toBe(true);
  expect(warnings.some((w) => /no WebSite|no Organization/.test(w))).toBe(false);
});

test('siteProfile ignore silences expectations; none and unset check nothing', async () => {
  const org = jsonLd({ '@context': 'https://schema.org', '@type': 'Organization', name: 'ACME' });
  const hints = async (siteProfile?: any) => (await buildDone(org, { siteProfile, warnOnMissingRecommended: false })).filter((w) => w.includes('siteProfile'));
  expect((await hints({ type: 'company', ignore: ['Person'] })).some((w) => /Person/.test(w))).toBe(false);
  expect((await hints('company')).some((w) => /Person/.test(w))).toBe(true);
  expect(await hints('none')).toEqual([]);
  expect(await hints(undefined)).toEqual([]);
});

test('the siteProfile options match the profiles web-checks knows', async () => {
  const { siteProfiles } = await import('@casoon/structured-data-wasm');
  const { webChecks } = await import('../src/utils/web-checks.ts');
  webChecks();
  const { SITE_PROFILES } = await import('../src/zod.ts');
  expect([...SITE_PROFILES].sort()).toEqual(siteProfiles().map((p) => p.profile).sort());
});

test('a recommended-field warning names the first page that has the gap', async () => {
  const org = jsonLd({ '@context': 'https://schema.org', '@type': 'Organization', name: 'ACME' });
  const warnings = await buildDonePages({ 'a.html': org, 'b.html': org });
  const sameAs = warnings.filter((w) => /missing recommended field "sameAs"/.test(w));
  expect(sameAs).toHaveLength(1);
  expect(sameAs[0]).toMatch(/"sameAs" in a\.html — add it/);
});
