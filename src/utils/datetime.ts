// One rule for schema.org date-time values: Google reads these fields as ISO 8601 date-times and
// flags values without a time or time zone ("Invalid datetime value"). Incomplete values are
// completed with the configured `timeZone` (default UTC); full values pass unchanged.

/** Properties Google reads as a date-time with time zone. */
const DATE_TIME_KEYS = new Set(['datePublished', 'dateModified', 'dateCreated', 'uploadDate', 'expires', 'validFrom', 'startDate', 'endDate']);

/** Event dates may be a date only (all-day events); publication events are date-times. */
const ALL_DAY_KEYS = new Set(['startDate', 'endDate']);
const PUBLICATION_EVENTS = new Set(['PublicationEvent', 'BroadcastEvent', 'OnDemandEvent']);

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const LOCAL_DATE_TIME_RE = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(:\d{2}(?:\.\d+)?)?$/;
const ZONED_DATE_TIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

const typesOf = (node: Record<string, any>): string[] => ([] as unknown[]).concat(node['@type'] ?? []).map(String);

function allowsDateOnly(node: Record<string, any>, key: string): boolean {
  return ALL_DAY_KEYS.has(key) && typesOf(node).some((t) => t.endsWith('Event') && !PUBLICATION_EVENTS.has(t));
}

/** UTC offset of `timeZone` at `instant`, as `+01:00` (or `Z` for zero). */
function offsetAt(instant: number, timeZone: string): string {
  const name = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
    .formatToParts(instant)
    .find((part) => part.type === 'timeZoneName')!.value;
  const offset = name.replace(/^GMT/, '');
  return offset === '' || offset === '+00:00' || offset === '-00:00' ? 'Z' : offset;
}

const offsetMinutes = (offset: string) =>
  offset === 'Z' ? 0 : (offset.startsWith('-') ? -1 : 1) * (Number(offset.slice(1, 3)) * 60 + Number(offset.slice(4, 6)));

/** The offset `timeZone` has at the wall-clock time `date`T`time` (seconds ignored). */
function offsetForWallTime(date: string, time: string, timeZone: string): string {
  const asUtc = Date.parse(`${date}T${time}Z`);
  const guess = offsetAt(asUtc, timeZone);
  return offsetAt(asUtc - offsetMinutes(guess) * 60_000, timeZone);
}

/** Whether a date-time value carries a time and a time zone. */
export function isZonedDateTime(value: string): boolean {
  return ZONED_DATE_TIME_RE.test(value);
}

/** Completes a date or a date-time without offset with `timeZone`; anything else is returned as is. */
export function completeDateTime(value: string, timeZone: string): string {
  if (DATE_RE.test(value)) return `${value}T00:00:00${offsetForWallTime(value, '00:00', timeZone)}`;
  const local = LOCAL_DATE_TIME_RE.exec(value);
  if (local) {
    const [, date, time, seconds = ':00'] = local;
    return `${date}T${time}${seconds}${offsetForWallTime(date, time, timeZone)}`;
  }
  return value;
}

export interface IncompleteDateTime {
  type: string;
  field: string;
  value: string;
}

/** Date-time fields in a JSON-LD tree that lack a time or time zone (all-day event dates excepted). */
export function incompleteDateTimes(value: unknown, path = ''): IncompleteDateTime[] {
  if (Array.isArray(value)) return value.flatMap((entry) => incompleteDateTimes(entry, path));
  if (!value || typeof value !== 'object') return [];
  const node = value as Record<string, any>;
  const type = typesOf(node)[0] ?? path;
  return Object.entries(node).flatMap(([key, val]) => {
    if (DATE_TIME_KEYS.has(key) && typeof val === 'string') {
      const fine = isZonedDateTime(val) || (allowsDateOnly(node, key) && DATE_RE.test(val));
      return fine ? [] : [{ type, field: key, value: val }];
    }
    return incompleteDateTimes(val, key);
  });
}

/**
 * Completes date-time fields throughout a JSON-LD tree. `onComplete` is called for every value
 * that was changed.
 */
export function completeDateTimes<T>(value: T, timeZone: string, onComplete?: (field: string, from: string) => void): T {
  if (Array.isArray(value)) return value.map((entry) => completeDateTimes(entry, timeZone, onComplete)) as T;
  if (!value || typeof value !== 'object' || value instanceof Date) return value;
  const node = value as Record<string, any>;
  const out: Record<string, any> = {};
  for (const [key, val] of Object.entries(node)) {
    if (DATE_TIME_KEYS.has(key) && typeof val === 'string' && !(allowsDateOnly(node, key) && DATE_RE.test(val))) {
      const completed = completeDateTime(val, timeZone);
      if (completed !== val) onComplete?.(key, val);
      out[key] = completed;
    } else {
      out[key] = completeDateTimes(val, timeZone, onComplete);
    }
  }
  return out as T;
}

let warnedUnsetTimeZone = false;

/** Warns once per process that dates were completed as UTC because no `timeZone` is configured. */
export function warnUnsetTimeZone(field: string, value: string, page: string): void {
  if (warnedUnsetTimeZone) return;
  warnedUnsetTimeZone = true;
  console.warn(
    `[astro-structured-data] Completed dates without a time zone as UTC (e.g. ${field} "${value}" on ${page}). ` +
      'Set timeZone in the integration options to choose the zone; it becomes required in 3.0.'
  );
}
