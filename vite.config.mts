import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

// Two pages: the character overlay (plain TS) and the settings panel (React).
// Sprite sheets live in assets/ and are served as static files.
export default defineConfig({
  root: resolve(__dirname, 'src/renderer'),
  base: './',
  publicDir: false,
  plugins: [react()],
  build: {
    assetsInlineLimit: 200_000,
    outDir: resolve(__dirname, 'dist/renderer'),
    emptyOutDir: true,
    target: 'chrome140',
    rollupOptions: {
      input: {
        character: resolve(__dirname, 'src/renderer/character/index.html'),
        settings: resolve(__dirname, 'src/renderer/settings/index.html'),
      },
    },
  },
  server: { port: 5199, strictPort: true },
  test: {
    root: __dirname,
    include: ['test/**/*.test.ts'],
    environment: 'node',
    testTimeout: 20000,
  },
} as any);
