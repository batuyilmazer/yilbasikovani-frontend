/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/react" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  /** "true" once the backend serves the Web Push endpoints (docs/backend/live-updates.md). */
  readonly VITE_PUSH_ENABLED?: string;
  /** "true" runs the in-browser mock backend in dev (src/mocks/, `npm run dev:mock`). */
  readonly VITE_MOCK?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

// Markdown files are compiled to HTML strings by the markdown-to-html plugin (vite.config.ts).
declare module '*.md' {
  const html: string;
  export default html;
}
