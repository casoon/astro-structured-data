import { z } from 'zod';
import { sitemapShape } from '../zod.js';

type SitemapOutput = z.output<z.ZodObject<typeof sitemapShape>>;

// Attributes that belong to Astro, not to the component: `slot` (places the component in a
// named slot of its parent, e.g. `<ArticleSchema slot="head" />`) and `data-astro-*`
// (e.g. `data-astro-cid-*` for scoped styles).
const isFrameworkProp = (key: string) => key === 'slot' || key.startsWith('data-astro-');

type Issue = z.core.$ZodIssue;

/**
 * Replaces a union's bare "Invalid input" with the issues of the branch the value was meant for.
 * A branch that fails only because the value has another kind (an object where an array is
 * expected) says nothing; when exactly one branch is left, its issues are shown, at the full
 * path. Anything else keeps the union issue.
 */
function expandUnions(issues: Issue[], base: PropertyKey[] = []): Issue[] {
  return issues.flatMap((issue): Issue[] => {
    const path = [...base, ...issue.path];
    if (issue.code === 'invalid_union') {
      const candidates = issue.errors.filter(
        (branch) => !branch.some((inner) => inner.code === 'invalid_type' && inner.path.length === 0)
      );
      if (candidates.length === 1) return expandUnions(candidates[0], path);
    }
    return [{ ...issue, path }];
  });
}

/**
 * Validates component props against the component's Zod schema (plus the sitemap props).
 * Unknown props are rejected. Throws — failing the build — with a readable error on invalid input.
 */
export function parseProps<T extends z.ZodObject>(
  component: string,
  schema: T,
  props: Record<string, unknown>,
  page: string
): z.output<T> & SitemapOutput {
  const ownProps = Object.fromEntries(Object.entries(props).filter(([key]) => !isFrameworkProp(key)));
  const result = schema.safeExtend(sitemapShape).strict().safeParse(ownProps);
  if (!result.success) {
    throw new Error(
      `[astro-structured-data] <${component}> on ${page} received invalid props:\n${z.prettifyError(new z.ZodError(expandUnions(result.error.issues)))}`
    );
  }
  return result.data as z.output<T> & SitemapOutput;
}

export function fail(component: string, page: string, message: string): never {
  throw new Error(`[astro-structured-data] <${component}> on ${page}: ${message}`);
}
