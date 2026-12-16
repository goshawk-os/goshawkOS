import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const WORKSPACE_ROOT = process.cwd();

export default defineConfig({
  root: path.resolve(WORKSPACE_ROOT, 'goshawk-assistant-app'),
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    outDir: path.resolve(WORKSPACE_ROOT, 'goshawk-assistant/web'),
    emptyOutDir: true,
    sourcemap: false,
    minify: 'esbuild',
    rollupOptions: {
      output: {
        manualChunks: undefined,
      },
    },
  },
});
