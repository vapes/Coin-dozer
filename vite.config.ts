import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { host: true, port: 3001 },
  build: { target: 'es2022', outDir: 'dist', chunkSizeWarningLimit: 4000 },
});
