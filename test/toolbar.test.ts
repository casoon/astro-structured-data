import { expect, test } from 'vitest';
import { collectWarnings, primaryType } from '../src/toolbar/checks.ts';
import { flattenItems, nodeFindings } from '../src/utils/assessment.ts';
import { webChecks } from '../src/utils/web-checks.ts';

test('LocalBusiness subtypes are checked as LocalBusiness', () => {
  expect(primaryType('Physiotherapy')).toBe('LocalBusiness');
  expect(primaryType('Thing')).toBe('Thing');
});

test('the toolbar items line up with the nodes web-checks reports', () => {
  const data = [null, { '@context': 'https://schema.org', '@graph': [null, { '@type': 'Article' }, 42, { '@type': 'Organization' }] }, { '@type': 'Event' }];
  const nodes = webChecks().assess([JSON.stringify(data)]).blocks[0].nodes;
  expect(flattenItems(data).map((item) => item['@type'])).toEqual(nodes.map((node) => node.types[0]));
  expect(nodeFindings(nodes[0]).recommended.map((f) => f.path)).toContain('headline');
});

test('flags date-times without a time zone', () => {
  const warnings = collectWarnings({ '@context': 'https://schema.org', '@type': 'Review', datePublished: '2026-11-15' }, false);
  expect(warnings).toContainEqual(expect.stringMatching(/'datePublished' has no time or time zone/));
  expect(collectWarnings({ '@context': 'https://schema.org', '@type': 'Event', startDate: '2026-12-24' }, false).join()).not.toMatch(/time zone/);
});
