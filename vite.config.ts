/// <reference types="vitest/config" />
import { readFile } from 'node:fs/promises';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { marked } from 'marked';

// Compiles src/contents/*.md to an HTML string at build time, so no markdown
// parser ships to the browser. Content is trusted (repo files only).
// gfm is off to match the previous react-markdown output (CommonMark, no autolinks).
function markdownToHtml(): Plugin {
  return {
    name: 'markdown-to-html',
    async load(id) {
      if (!id.endsWith('.md')) return null;
      const html = await marked.parse(await readFile(id, 'utf8'), { gfm: false });
      return `export default ${JSON.stringify(html)};`;
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    markdownToHtml(),
    react({
      babel: {
        plugins: [['babel-plugin-react-compiler']],
      },
    }),
  ],
  server: {
    // Proxy API requests to backend during development
    proxy: {
      '/api': {
        target: 'http://localhost:3000', // Backend URL
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx'],
    },
  },
});
