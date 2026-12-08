// Dev-only config for the ?mock=1 UI harness (screenshots and Playwright). Not used by Devvit builds.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  root: fileURLToPath(new URL('./src/client', import.meta.url)),
  plugins: [react(), tailwind()],
  server: { port: 5199, strictPort: true, fs: { allow: [fileURLToPath(new URL('.', import.meta.url))] } },
});
