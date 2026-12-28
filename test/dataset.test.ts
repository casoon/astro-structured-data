import { beforeEach, expect, test, vi } from 'vitest';
import * as C from '../src/components/index.ts';
import { renderGraphScript } from '../src/utils/json-ld.ts';
import { missingRecommended, validateRecommended } from '../src/zod.ts';
import { render } from './helpers.ts';

const config = vi.hoisted(() => ({ current: {} as Record<string, any> }));
vi.mock('virtual:astro-structured-data/config', () => ({ getGlobalConfig: () => config.current }));

beforeEach(() => {
  config.current = { siteUrl: 'https://example.com', useGraph: false, generateMeta: false };
});

const minimal = { name: 'Fossil CO₂ emissions', description: 'Annual fossil CO₂ emissions by country from 1850 to 2024.' };
const emissions = {
  ...minimal,
  id: 'https://example.com/atmosphere/#emissions',
  url: '/atmosphere/',
  creator: { type: 'Organization', name: 'Global Carbon Project', url: 'https://www.globalcarbonproject.org/' },
  isBasedOn: { name: 'Our World in Data', url: 'https://ourworldindata.org/co2-emissions' },
  license: 'https://creativecommons.org/licenses/by/4.0/',
  spatialCoverage: ['World', { type: 'Country', name: 'Germany' }],
  temporalCoverage: '1850/2024',
  distribution: [
    { contentUrl: '/data/emissions.csv', encodingFormat: 'text/csv' },
    { contentUrl: '/data/emissions.json', encodingFormat: 'application/json' },
  ],
};

test('outputs one DataDownload per format, apart from the page URL', async () => {
  const { scripts } = await render(C.DatasetSchema, emissions);
  expect(scripts).toHaveLength(1);
  expect(scripts[0].data).toEqual({
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    '@id': 'https://example.com/atmosphere/#emissions',
    name: minimal.name,
    description: minimal.description,
    url: 'https://example.com/atmosphere/',
    creator: { '@type': 'Organization', name: 'Global Carbon Project', url: 'https://www.globalcarbonproject.org/' },
    isBasedOn: { '@type': 'CreativeWork', name: 'Our World in Data', url: 'https://ourworldindata.org/co2-emissions' },
    license: 'https://creativecommons.org/licenses/by/4.0/',
    spatialCoverage: ['World', { '@type': 'Country', name: 'Germany' }],
    temporalCoverage: '1850/2024',
    distribution: [
      { '@type': 'DataDownload', contentUrl: 'https://example.com/data/emissions.csv', encodingFormat: 'text/csv' },
      { '@type': 'DataDownload', contentUrl: 'https://example.com/data/emissions.json', encodingFormat: 'application/json' },
    ],
  });
  expect(validateRecommended('Dataset', emissions)).toEqual([]);
  expect(missingRecommended(scripts[0].data)).toEqual([]);
});

test('minimal props: only name and description, the rest is recommended', async () => {
  const { scripts } = await render(C.DatasetSchema, minimal);
  expect(scripts[0].data).toEqual({ '@context': 'https://schema.org', '@type': 'Dataset', ...minimal });
  expect(missingRecommended(scripts[0].data)).toEqual(['creator', 'license', 'distribution']);
});

test('graph mode: a dataset without a license stays without one next to licensed nodes', async () => {
  config.current.useGraph = true;
  const locals: Record<string, any> = {};
  await render(C.CreativeWorkSchema, { name: 'Site' }, locals);
  await render(C.DatasetSchema, emissions, locals);
  await render(C.DatasetSchema, { ...minimal, name: 'Other data' }, locals);
  const json = renderGraphScript(locals.structuredDataGraph).replace(/<[^>]+>/g, '');
  const datasets = JSON.parse(json)['@graph'].filter((node: any) => node['@type'] === 'Dataset');
  expect(datasets.map((node: any) => node.license)).toEqual(['https://creativecommons.org/licenses/by/4.0/', undefined]);
  expect(datasets[0].distribution.map((entry: any) => entry.encodingFormat)).toEqual(['text/csv', 'application/json']);
});

test.each(['2008', '1850/2024', '1950-01-01/2013-12-18', '2013-12-19/..', '../2020-05', '2024/2024-05', '2024-01-01T00:00Z/2024-01-02T00:00:00+01:00'])(
  'accepts the period %s', async (temporalCoverage) => {
    const { scripts } = await render(C.DatasetSchema, { ...minimal, temporalCoverage });
    expect(scripts[0].data.temporalCoverage).toBe(temporalCoverage);
  }
);

const csv = emissions.distribution[0];
test.each([
  ['no description', { description: undefined }, /description/],
  ['a description Google finds too short', { description: 'CO₂ by country' }, /50 to 5000/],
  ['a download without URL', { distribution: [csv, { encodingFormat: 'application/json' }] }, /distribution\[1\]\.contentUrl/],
  ['a download without format', { distribution: [{ contentUrl: '/a.csv' }] }, /distribution\[0\]\.encodingFormat/],
  ['a relative download URL', { distribution: [{ ...csv, contentUrl: 'data/a.csv' }] }, /distribution\[0\]\.contentUrl/],
  ['a format that is not a MIME type', { distribution: [{ ...csv, encodingFormat: 'CSV' }] }, /MIME type/],
  ['an unknown download field', { distribution: [{ ...csv, format: 'csv' }] }, /format/],
  ['an empty list of downloads', { distribution: [] }, /distribution/],
  ['a license that is not a URL', { license: 'CC BY 4.0' }, /license/],
  ['a source without id or url', { isBasedOn: { name: 'Our World in Data' } }, /"id" or "url"/],
  ['a period in words', { temporalCoverage: '1850-2024' }, /ISO 8601/],
  ['a period that ends before it starts', { temporalCoverage: '2024/1850' }, /before its start/],
  ['an open period without a date', { temporalCoverage: '../..' }, /ISO 8601/],
])('rejects %s', async (_label, props, message) => {
  await expect(render(C.DatasetSchema, { ...minimal, ...props })).rejects.toThrow(message);
});
