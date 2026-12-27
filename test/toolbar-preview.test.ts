import { afterEach, beforeEach, expect, test } from 'vitest';
import { renderGooglePreview } from '../src/toolbar/preview.ts';

// Minimal DOM stand-in: renderGooglePreview only creates elements and appends them.
type FakeElement = { tagName: string; className: string; innerText: string; children: FakeElement[]; [key: string]: any };
const fakeDocument = {
  createElement: (tagName: string): FakeElement => {
    const element: FakeElement = {
      tagName,
      className: '',
      innerText: '',
      children: [],
      style: {},
      setAttribute() {},
      appendChild(child: FakeElement) {
        element.children.push(child);
        return child;
      },
      append(...children: FakeElement[]) {
        element.children.push(...children);
      },
    };
    return element;
  },
  createTextNode: (text: string) => ({ tagName: '#text', className: '', innerText: text, children: [] }),
};

const texts = (element: FakeElement | string): string[] =>
  typeof element === 'string' ? [element] : [element.innerText, element.textContent, ...(element.children ?? []).flatMap(texts)];

beforeEach(() => {
  (globalThis as any).document = fakeDocument;
});
afterEach(() => {
  delete (globalThis as any).document;
});

// Every renderer that shows a description goes through the shared snippet helper.
test.each([
  ['Product', { '@type': 'Product', name: 'Widget', description: 'A sturdy widget.' }, 'A sturdy widget.'],
  ['Event', { '@type': 'Event', name: 'Meetup', description: 'Monthly meetup.' }, 'Monthly meetup.'],
  ['FAQPage', { '@type': 'FAQPage', mainEntity: [] }, 'Google no longer shows FAQ rich results (retired May 2026). Content check only:'],
  ['fallback', { '@type': 'Thing', name: 'Thing', description: 'Any thing.' }, 'Any thing.'],
])('the %s preview shows its snippet', (_label, data, snippet) => {
  const preview = renderGooglePreview(data) as unknown as FakeElement;
  expect(texts(preview)).toContain(snippet);
});

const shown = (data: any) => texts(renderGooglePreview(data) as unknown as FakeElement).filter(Boolean);

test('the job preview shows the title and the salary unit the component outputs', () => {
  const lines = shown({
    '@type': 'JobPosting', title: 'Developer',
    baseSalary: { '@type': 'MonetaryAmount', currency: 'EUR', value: { '@type': 'QuantitativeValue', value: 25, unitText: 'HOUR' } },
  });
  expect(lines).toContain('Developer');
  expect(lines).not.toContain('Untitled Document');
  expect(lines).toContain('💵 EUR 25 / hour');
});

test.each([['PT1H2M10S', '1:02:10'], ['PT2M5S', '2:05'], ['PT45S', '0:45'], ['PT90M', '1:30:00']])('the video preview shows %s as %s', (duration, text) => {
  expect(shown({ '@type': 'VideoObject', name: 'Clip', duration })).toContain(text);
});

test('the product preview shows stock only for an offer', () => {
  expect(shown({ '@type': 'Product', name: 'P' })).not.toContain('In stock');
  expect(shown({ '@type': 'Product', name: 'P', offers: { price: 5 } })).toContain('In stock');
  expect(shown({ '@type': 'Product', name: 'P', offers: { price: 5, availability: 'https://schema.org/OutOfStock' } })).toContain('Out of stock');
});

test('markup the components do not produce does not break the preview', () => {
  expect(shown({ '@type': 'JobPosting', title: 'Dev', employmentType: ['FULL_TIME', 'CONTRACTOR'] })).toContain('💼 FULL TIME, CONTRACTOR');
  expect(shown({ '@type': 'Recipe', name: 'R', nutrition: { calories: 250 } })).toContain('250 cal');
  expect(shown({ '@type': 'Recipe', name: 'R', nutrition: { calories: '250 kcal' } })).toContain('250 kcal');
  expect(shown({ '@type': 'Product', name: 'P', aggregateRating: { ratingValue: 7, reviewCount: 1 } })).toContain('★★★★★');
});
