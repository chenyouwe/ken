import { defineConfig } from 'vitest/config';
import { glslSlim } from './tools/vite-plugin-glsl-slim';

export default defineConfig({
  base: './',
  plugins: [glslSlim(), {
    name: 'preload-game-entry',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_, { bundle }) {
        const entry = Object.values(bundle ?? {}).find(chunk =>
          chunk.type === 'chunk' && chunk.facadeModuleId?.endsWith('/src/main.ts'));
        if (!entry || entry.type !== 'chunk') return [];
        return [
          { tag: 'link', attrs: { rel: 'modulepreload', crossorigin: '', href: './' + entry.fileName } },
          ...Array.from(entry.viteMetadata?.importedCss ?? [], file => ({
            tag: 'link', attrs: { rel: 'preload', as: 'style', href: './' + file },
          })),
        ];
      },
    },
  }],
  server: {
    port: 5173,
    watch: { ignored: ['**/trailer/**', '**/dist/**', '**/docs/**'] },
  },
  build: {
    target: 'es2022',
    sourcemap: true,
    chunkSizeWarningLimit: 1200,
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
