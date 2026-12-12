import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    watch: {
      ignored: ['**/*.crdownload', '**/*.tmp', '**/*.part'],
      awaitWriteFinish: {
        stabilityThreshold: 350,
        pollInterval: 100,
      },
    },
  },
});
