import { describe, expect, test } from 'vitest';
import { completeDateTime, completeDateTimes, incompleteDateTimes, isZonedDateTime } from '../src/utils/datetime.ts';

describe('completeDateTime', () => {
  test.each([
    ['2026-11-15', 'UTC', '2026-11-15T00:00:00Z'],
    ['2026-11-15', 'Europe/Berlin', '2026-11-15T00:00:00+01:00'],
    ['2026-07-15', 'Europe/Berlin', '2026-07-15T00:00:00+02:00'],
    ['2026-11-15T10:00', 'Europe/Berlin', '2026-11-15T10:00:00+01:00'],
    ['2026-11-15T10:00:30.5', 'America/New_York', '2026-11-15T10:00:30.5-05:00'],
    ['2026-11-15', 'Asia/Kolkata', '2026-11-15T00:00:00+05:30'],
    // Around the DST switch the offset of the wall-clock time counts, not the one at UTC midnight.
    ['2026-03-29T12:00', 'Europe/Berlin', '2026-03-29T12:00:00+02:00'],
    ['2026-10-25T00:30', 'Europe/Berlin', '2026-10-25T00:30:00+02:00'],
  ])('%s in %s → %s', (value, zone, expected) => {
    expect(completeDateTime(value, zone)).toBe(expected);
  });

  test('leaves full values and anything else alone', () => {
    for (const value of ['2026-11-15T10:00:00+01:00', '2026-11-15T10:00:00Z', '2026-11-15T10:00Z', 'soon']) {
      expect(completeDateTime(value, 'Europe/Berlin')).toBe(value);
    }
  });
});

test('isZonedDateTime', () => {
  expect(isZonedDateTime('2026-11-15T10:00:00.123+01:00')).toBe(true);
  expect(isZonedDateTime('2026-11-15T10:00Z')).toBe(true);
  expect(isZonedDateTime('2026-11-15')).toBe(false);
  expect(isZonedDateTime('2026-11-15T10:00')).toBe(false);
});

describe('completeDateTimes', () => {
  test('completes date-time fields in nested nodes and reports each change', () => {
    const changed: string[] = [];
    const out = completeDateTimes(
      {
        '@type': 'BlogPosting',
        datePublished: '2026-11-15',
        dateModified: '2026-11-16T09:30:00+01:00',
        foundingDate: '2001-01-01',
        hasPart: [{ '@type': 'BlogPosting', datePublished: '2026-11-20T08:00' }],
        offers: { '@type': 'Offer', validFrom: '2026-12-01', priceValidUntil: '2026-12-31' },
      },
      'Europe/Berlin',
      (field, value) => changed.push(`${field}=${value}`)
    );
    expect(out).toEqual({
      '@type': 'BlogPosting',
      datePublished: '2026-11-15T00:00:00+01:00',
      dateModified: '2026-11-16T09:30:00+01:00',
      foundingDate: '2001-01-01',
      hasPart: [{ '@type': 'BlogPosting', datePublished: '2026-11-20T08:00:00+01:00' }],
      offers: { '@type': 'Offer', validFrom: '2026-12-01T00:00:00+01:00', priceValidUntil: '2026-12-31' },
    });
    expect(changed).toEqual(['datePublished=2026-11-15', 'datePublished=2026-11-20T08:00', 'validFrom=2026-12-01']);
  });

  test('keeps all-day event dates but completes publication events', () => {
    expect(completeDateTimes({ '@type': 'MusicEvent', startDate: '2026-12-24', endDate: '2026-12-24T22:00' }, 'UTC')).toEqual({
      '@type': 'MusicEvent', startDate: '2026-12-24', endDate: '2026-12-24T22:00:00Z',
    });
    expect(completeDateTimes({ '@type': 'BroadcastEvent', startDate: '2026-12-24' }, 'UTC')).toEqual({
      '@type': 'BroadcastEvent', startDate: '2026-12-24T00:00:00Z',
    });
  });
});

test('incompleteDateTimes lists date-time fields without a time zone', () => {
  expect(
    incompleteDateTimes([
      { '@type': 'ProfilePage', dateModified: '2026-11-15', mainEntity: { '@type': 'Person', birthDate: '1990-01-01' } },
      { '@type': 'Event', startDate: '2026-12-24', endDate: '2026-12-24T22:00' },
      { '@type': 'VideoObject', uploadDate: '2026-11-15T10:00:00Z' },
    ])
  ).toEqual([
    { type: 'ProfilePage', field: 'dateModified', value: '2026-11-15' },
    { type: 'Event', field: 'endDate', value: '2026-12-24T22:00' },
  ]);
});
