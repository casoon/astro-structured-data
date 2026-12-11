declare module 'virtual:astro-structured-data/config' {
  import type { StructuredDataOptions } from './index.js';
  export function getGlobalConfig(): StructuredDataOptions & { trailingSlash?: 'always' | 'never' | 'ignore' };
}

declare module '*.wasm?url' {
  const url: string;
  export default url;
}
