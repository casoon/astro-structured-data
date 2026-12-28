import type { AstroIntegration } from 'astro';
import { z } from 'zod';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { tokenize } from './utils/html.js';
import { incompleteDateTimes } from './utils/datetime.js';
import { nodeFindings, retiredMessage, duplicateMessage } from './utils/assessment.js';
import { webChecks } from './utils/web-checks.js';
import { structuredDataOptionsSchema, type StructuredDataOptions } from './zod.js';

export type { StructuredDataOptions };
export type { SchemaItem } from './schema-item.js';

/** Contents of the real JSON-LD blocks — not those in comments or inside other scripts. */
function* jsonLdBlocks(html: string): Generator<string> {
  for (const tag of tokenize(html)) {
    if (tag.kind === 'start' && tag.name === 'script' && tag.attrs.type?.trim().toLowerCase() === 'application/ld+json') {
      yield tag.content ?? '';
    }
  }
}

export default function structuredData(options: StructuredDataOptions = {}): AstroIntegration {
  const parsed = structuredDataOptionsSchema.safeParse(options);
  if (!parsed.success) {
    throw new Error(`[astro-structured-data] Invalid integration options:\n${z.prettifyError(parsed.error)}`);
  }

  const siteProfile = typeof parsed.data.siteProfile === 'string' ? { type: parsed.data.siteProfile } : parsed.data.siteProfile;

  return {
    name: 'astro-structured-data',
    hooks: {
      'astro:config:setup': ({ addDevToolbarApp, addMiddleware, updateConfig, config }) => {
        const siteUrl = options.siteUrl ?? config.site;
        if (!siteUrl) {
          throw new Error(
            '[astro-structured-data] No siteUrl provided and no `site` set in astro.config. ' +
            'Add `site: "https://example.com"` to your Astro config or pass `siteUrl` to the integration.'
          );
        }
        // The parsed options: schema.org objects in the defaults carry their nested @types.
        // `trailingSlash` is Astro's setting; components use it as the default for their URLs.
        const resolvedOptions = { ...parsed.data, siteUrl, trailingSlash: config.trailingSlash };

        const virtualModuleId = 'virtual:astro-structured-data/config';
        const resolvedVirtualModuleId = '\0' + virtualModuleId;

        updateConfig({
          vite: {
            plugins: [
              {
                name: 'astro-structured-data-vite',
                resolveId(id) {
                  if (id === virtualModuleId) {
                    return resolvedVirtualModuleId;
                  }
                },
                load(id) {
                  if (id === resolvedVirtualModuleId) {
                    return `export function getGlobalConfig() {
                      return ${JSON.stringify(resolvedOptions)};
                    }`;
                  }
                },
              },
            ],
          },
        });

        // Page-level checks and meta tags need the fully rendered page, so they run as middleware.
        addMiddleware({
          entrypoint: new URL('./middleware.js', import.meta.url),
          order: 'pre',
        });

        // Add the Dev Toolbar App for validation
        addDevToolbarApp({
          id: 'structured-data-validator',
          name: 'Structured Data',
          icon: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="astro-structured-data-icon" style="width: 100%; height: 100%;"><circle cx="12" cy="5" r="3"></circle><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path><path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3"></path></svg>`,
          entrypoint: fileURLToPath(new URL('./dev-toolbar.js', import.meta.url)),
        });
      },

      'astro:build:done': async ({ dir, logger }) => {
        const outputDir = fileURLToPath(dir);
        let entries: string[];
        try {
          entries = (await readdir(outputDir, { recursive: true })) as string[];
        } catch {
          return;
        }
        const htmlFiles = entries.filter(f => f.endsWith('.html'));

        // Deduplicate: warn once per (type, field) across all pages
        const warned = new Set<string>();
        const warnOnce = (key: string, message: string, log: (message: string) => void = logger.warn.bind(logger)) => {
          if (warned.has(key)) return;
          warned.add(key);
          log(`[structured-data] ${message}`);
        };
        const { assess, assessSiteProfile, collectTypes } = webChecks();
        const foundTypes = new Set<string>();

        for (const file of htmlFiles) {
          const html = await readFile(join(outputDir, file), 'utf-8');
          const blocks: string[] = [];

          for (const block of jsonLdBlocks(html)) {
            blocks.push(block);
            let data: any;
            try {
              data = JSON.parse(block);
            } catch (error) {
              throw new Error(`[astro-structured-data] Invalid JSON-LD in ${file}: ${(error as Error).message}`);
            }
            // A block holds one item, an array of items, or a @graph (also inside such an array).
            // Nulls carry no data and are skipped; anything else that is not an object can't be checked.
            const items: any[] = (Array.isArray(data) ? data : [data])
              .flatMap((entry: any) => (Array.isArray(entry?.['@graph']) ? entry['@graph'] : [entry]))
              .filter((item: unknown) => {
                if (item === null) return false;
                if (typeof item === 'object' && !Array.isArray(item)) return true;
                logger.warn(`[structured-data] Unsupported JSON-LD in ${file}: expected an object, got ${Array.isArray(item) ? 'array' : typeof item}`);
                return false;
              });

            // Hand-written or other JSON-LD on the page: Google flags date-times without a time zone.
            for (const { type, field, value } of incompleteDateTimes(items)) {
              const key = `datetime:${type}:${field}`;
              if (!warned.has(key)) {
                warned.add(key);
                logger.warn(`[structured-data] ${type} "${field}" in ${file} has no time or time zone: "${value}" — use a full ISO 8601 date-time like "2026-11-15T10:00:00+01:00"`);
              }
            }
          }

          // The rules for Google's rich results come from web-checks (@casoon/structured-data-wasm).
          if (blocks.length === 0) continue;
          const page = assess(blocks);
          for (const type of collectTypes(blocks)) foundTypes.add(type);
          for (const node of page.blocks.flatMap((block) => block.nodes)) {
            const findings = nodeFindings(node);
            for (const { key, message } of findings.required) warnOnce(key, `${message} in ${file}`);
            if (options.warnOnMissingRecommended !== false) {
              for (const { key, message } of findings.recommended) {
                warnOnce(key, `${message} in ${file} — add it for richer search results. Disable with warnOnMissingRecommended: false`);
              }
            }
            for (const { key, message } of findings.vocab) warnOnce(key, `${message} in ${file}`);
            for (const assessment of findings.retired) {
              warnOnce(`retired:${assessment.schema_type}:${assessment.feature}`, retiredMessage(assessment), logger.info.bind(logger));
            }
          }
          for (const { schema_type, blocks: inBlocks } of page.duplicate_types) {
            warnOnce(`duplicate:${schema_type}`, `${duplicateMessage(schema_type, inBlocks.length)} (${file})`);
          }
        }

        // Which types a site of this kind usually has are missing from every page (hints only).
        if (siteProfile) {
          for (const { alternatives, reason } of assessSiteProfile(siteProfile.type, [...foundTypes], siteProfile.ignore)) {
            logger.warn(`[structured-data] siteProfile "${siteProfile.type}": no ${alternatives.join(' or ')} on any page — ${reason}`);
          }
        }
      },
    },
  };
}
