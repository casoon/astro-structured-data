import { withLocalBusiness } from '../local-business-types.js';
import { incompleteDateTimes } from '../utils/datetime.js';

// Types the Google preview knows.
const PREVIEW_TYPES = new Set([
  'Article', 'BlogPosting', 'NewsArticle', 'FAQPage', 'Product', 'CollectionPage', 'BreadcrumbList',
  'LocalBusiness', 'Event', 'Organization', 'WebSite', 'ProfilePage', 'JobPosting', 'SoftwareApplication',
  'Recipe', 'VideoObject',
]);

/** The type to preview: for an `@type` array the first one the preview knows. */
export function primaryType(value: unknown): string | undefined {
  // LocalBusiness subtypes are checked and previewed as LocalBusiness.
  const types = withLocalBusiness((Array.isArray(value) ? value : [value]).filter((t): t is string => typeof t === 'string'));
  return types.find((t) => PREVIEW_TYPES.has(t)) ?? types[0];
}

/** Note for markup Google no longer turns into a rich result; the markup itself stays valid schema.org. */
export function retiredFeatureNote(data: any): string | undefined {
  const types: unknown[] = [data['@type']].flat();
  if (types.includes('FAQPage')) {
    return 'No rich result anymore: Google retired FAQ rich results on 7 May 2026. The markup stays valid schema.org.';
  }
  if (types.includes('WebSite') && [data.potentialAction].flat().some((action: any) => action?.['@type'] === 'SearchAction')) {
    return 'No rich result anymore: Google retired the sitelinks search box in November 2024. The SearchAction stays valid schema.org.';
  }
  return undefined;
}

/**
 * Checks web-checks (the rules for Google's rich results, see `utils/assessment.ts`) does not
 * cover; returns human-readable warnings for the panel.
 */
export function collectWarnings(data: any, isGraphMember: boolean): string[] {
  const warnings: string[] = [];
  if (!isGraphMember && !data['@context']) {
    warnings.push("Missing '@context' property (should be 'https://schema.org')");
  }

  if (primaryType(data['@type']) === 'CollectionPage') {
    const list = data.mainEntity;
    if (list?.['@type'] === 'ItemList' && Array.isArray(list.itemListElement)) {
      const types = new Set(list.itemListElement.map((el: any) => el?.item?.['@type']).filter(Boolean));
      if (types.size > 1) warnings.push(`CollectionPage list items should all have the same type (found ${[...types].join(', ')})`);
    }
  }

  for (const { field, value } of incompleteDateTimes(data)) {
    warnings.push(`'${field}' has no time or time zone ("${value}"); Google expects a date-time like "2026-11-15T10:00:00+01:00"`);
  }

  return warnings;
}
