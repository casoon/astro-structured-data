// Node side of `@casoon/structured-data-wasm`: loads the WASM synchronously from the package.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { assess, assessSiteProfile, collectTypes, initSync } from '@casoon/structured-data-wasm';

let ready = false;

/** The web-checks functions, with the WASM instantiated on first use. */
export function webChecks() {
  if (!ready) {
    const path = createRequire(import.meta.url).resolve('@casoon/structured-data-wasm/structured_data_wasm_bg.wasm');
    initSync({ module: readFileSync(path) });
    ready = true;
  }
  return { assess, assessSiteProfile, collectTypes };
}
