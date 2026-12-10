import { isAggregateOffer, missingOfferPrice } from '../utils/offers.js';
import { withLocalBusiness } from '../local-business-types.js';
import { incompleteDateTimes } from '../utils/datetime.js';
import { hasPaywalledPart } from '../utils/reference.js';

// Types the toolbar has content checks for; anything else is shown as "Not checked", never "Valid".
export const CHECKED_TYPES = new Set([
  'Article', 'BlogPosting', 'NewsArticle', 'FAQPage', 'Product', 'CollectionPage', 'BreadcrumbList',
  'LocalBusiness', 'Event', 'Organization', 'WebSite', 'ProfilePage', 'JobPosting', 'SoftwareApplication',
  'Recipe', 'VideoObject',
]);

/** The type to check and preview: for an `@type` array the first one the toolbar knows. */
export function primaryType(value: unknown): string | undefined {
  // LocalBusiness subtypes are checked and previewed as LocalBusiness.
  const types = withLocalBusiness((Array.isArray(value) ? value : [value]).filter((t): t is string => typeof t === 'string'));
  return types.find((t) => CHECKED_TYPES.has(t)) ?? types[0];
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

/** Content checks per schema type; returns human-readable warnings for the panel. */
export function collectWarnings(data: any, isGraphMember: boolean): string[] {
  const warnings: string[] = [];
  if (!isGraphMember && !data['@context']) {
    warnings.push("Missing '@context' property (should be 'https://schema.org')");
  }

  // Type specific checks
  const schemaType = primaryType(data['@type']);
  if (schemaType === 'Article' || schemaType === 'BlogPosting' || schemaType === 'NewsArticle') {
    // Google defines no required Article properties, only recommended ones.
    if (!data.headline) warnings.push("Missing 'headline' (recommended by Google for Articles)");
    if (!data.author) warnings.push("Missing 'author' (recommended by Google for Articles)");
    if (!data.image) warnings.push("Missing 'image' (recommended by Google for Articles)");
    if (!data.datePublished) warnings.push("Missing 'datePublished' (recommended by Google for Articles)");
  } else if (schemaType === 'FAQPage') {
    if (!data.mainEntity || !Array.isArray(data.mainEntity) || data.mainEntity.length === 0) {
      warnings.push("FAQPage must have a non-empty 'mainEntity' list of Questions");
    } else {
      data.mainEntity.forEach((q: any, i: number) => {
        if (!q.name) warnings.push(`Question #${i + 1} is missing 'name' (the question text)`);
        if (!q.acceptedAnswer || !q.acceptedAnswer.text) warnings.push(`Question #${i + 1} is missing 'acceptedAnswer.text' (the answer)`);
      });
    }
  } else if (schemaType === 'Product') {
    if (!data.name) warnings.push("Missing 'name'");
    if (!data.image) warnings.push("Missing 'image' (Google requires this for Products)");
    if (!data.offers) {
      warnings.push("Missing 'offers' (recommended for Google Rich Results)");
    } else {
      const validateOffer = (offer: any, suffix = "") => {
        if (offer === null || typeof offer !== 'object') {
          warnings.push(`Offer${suffix} must be an object`);
          return;
        }
        const label = `${isAggregateOffer(offer) ? 'AggregateOffer' : 'Offer'}${suffix}`;
        for (const field of missingOfferPrice(offer)) warnings.push(`${label} is missing '${field}'`);
        if (isAggregateOffer(offer)) {
          if (offer.highPrice == null) warnings.push(`${label} is missing 'highPrice' (recommended)`);
        } else {
          if (!offer.shippingDetails) warnings.push(`${label} is missing 'shippingDetails' (recommended for Google Merchant Listings)`);
          if (!offer.hasMerchantReturnPolicy) warnings.push(`${label} is missing 'hasMerchantReturnPolicy' (recommended for Google Merchant Listings)`);
        }
      };

      if (Array.isArray(data.offers)) {
        data.offers.forEach((o: any, idx: number) => validateOffer(o, ` #${idx + 1}`));
      } else {
        validateOffer(data.offers);
      }
    }
  } else if (schemaType === 'CollectionPage') {
    if (!data.name) warnings.push("Missing collection 'name'");
    if (!data.mainEntity) {
      warnings.push("CollectionPage should have a 'mainEntity' pointing to an ItemList");
    } else if (data.mainEntity['@type'] !== 'ItemList') {
      warnings.push("CollectionPage mainEntity must be of type 'ItemList'");
    } else {
      const list = data.mainEntity;
      if (!list.itemListElement || !Array.isArray(list.itemListElement) || list.itemListElement.length === 0) {
        warnings.push("CollectionPage ItemList must have non-empty 'itemListElement' list");
      } else {
        list.itemListElement.forEach((el: any, i: number) => {
          if (el['@type'] !== 'ListItem') warnings.push(`Item #${i + 1} in collection list is not a 'ListItem'`);
          if (!el.item && !el.url) warnings.push(`ListItem #${i + 1} in collection has neither 'item' nor 'url'`);
        });
        const types = new Set(list.itemListElement.map((el: any) => el.item?.['@type']).filter(Boolean));
        if (types.size > 1) warnings.push(`CollectionPage list items should all have the same type (found ${[...types].join(', ')})`);
      }
    }
  } else if (schemaType === 'BreadcrumbList') {
    if (!data.itemListElement || !Array.isArray(data.itemListElement) || data.itemListElement.length === 0) {
      warnings.push("BreadcrumbList must have 'itemListElement' containing ListItems");
    } else {
      if (data.itemListElement.length < 2) {
        warnings.push("BreadcrumbList should contain at least 2 items for Google Rich Results");
      }
      data.itemListElement.forEach((item: any, i: number) => {
        if (!item.position) warnings.push(`Breadcrumb item #${i + 1} is missing 'position'`);
        if (!item.name) warnings.push(`Breadcrumb item #${i + 1} is missing 'name'`);
        if (!item.item) warnings.push(`Breadcrumb item #${i + 1} is missing 'item' (the URL)`);
      });
    }
  } else if (schemaType === 'LocalBusiness') {
    if (!data.name) warnings.push("Missing business 'name'");
    if (!data.address) warnings.push("Missing business 'address'");
  } else if (schemaType === 'Event') {
    if (!data.name) warnings.push("Missing event 'name'");
    if (!data.startDate) warnings.push("Missing event 'startDate'");
    if (!data.location) warnings.push("Missing event 'location'");
  } else if (schemaType === 'Organization') {
    if (!data.name) warnings.push("Missing organization 'name'");
  } else if (schemaType === 'WebSite') {
    if (!data.name) warnings.push("Missing website 'name'");
    if (!data.url) warnings.push("Missing website 'url'");
  } else if (schemaType === 'ProfilePage') {
    if (!data.mainEntity) warnings.push("ProfilePage must specify 'mainEntity' (Person)");
    else if (data.mainEntity['@type'] !== 'Person') warnings.push("ProfilePage mainEntity must be of type 'Person'");
  } else if (schemaType === 'JobPosting') {
    if (!data.title) warnings.push("Missing job 'title'");
    if (!data.description) warnings.push("Missing job 'description'");
    if (!data.datePosted) warnings.push("Missing job 'datePosted'");
    if (!data.hiringOrganization) warnings.push("Missing job 'hiringOrganization'");
    if (!data.jobLocation && data.jobLocationType !== 'TELECOMMUTE') {
      warnings.push("Missing job 'jobLocation' (or jobLocationType 'TELECOMMUTE' for remote jobs)");
    }
  } else if (schemaType === 'SoftwareApplication') {
    if (!data.name) warnings.push("Missing software 'name'");
    if (!data.operatingSystem) warnings.push("Missing software 'operatingSystem'");
    if (!data.applicationCategory) warnings.push("Missing software 'applicationCategory'");
  } else if (schemaType === 'Recipe') {
    if (!data.name) warnings.push("Missing recipe 'name'");
    if (!data.description) warnings.push("Missing recipe 'description'");
    if (!data.recipeIngredient || !Array.isArray(data.recipeIngredient) || data.recipeIngredient.length === 0) {
      warnings.push("Recipe must have at least one ingredient under 'recipeIngredient'");
    }
    if (!data.recipeInstructions) {
      warnings.push("Recipe must have 'recipeInstructions'");
    }
  } else if (schemaType === 'VideoObject') {
    if (!data.name) warnings.push("Missing video 'name'");
    if (!data.description) warnings.push("Missing video 'description'");
    if (!data.thumbnailUrl && !data.thumbnail) warnings.push("Missing video 'thumbnailUrl'");
    if (!data.uploadDate) warnings.push("Missing video 'uploadDate'");
  }

  if (data.isAccessibleForFree === false && !hasPaywalledPart(data)) {
    warnings.push("'isAccessibleForFree' is false but no paywalled section is marked (recommended: 'hasPart' with a WebPageElement, 'isAccessibleForFree' false and a 'cssSelector')");
  }

  for (const { field, value } of incompleteDateTimes(data)) {
    warnings.push(`'${field}' has no time or time zone ("${value}"); Google expects a date-time like "2026-11-15T10:00:00+01:00"`);
  }

  return warnings;
}
