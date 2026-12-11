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
