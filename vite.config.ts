import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Enable source maps for E2E coverage collection
  build: {
    sourcemap: true,
    // The scripts directory is outside src/, so it won't be included in the build
    // This is enforced by tsconfig.app.json which only includes "src"
    rollupOptions: {
      // Additional safety: exclude any scripts directory imports
      external: (id) => {
        // Exclude scripts directory and write operations file
        if (id.includes('/scripts/') || id.includes('\\scripts\\')) {
          return true;
        }
        if (id.includes('lunchMoneyWrite')) {
          return true;
        }
        return false;
      },
    },
  },
  // Enable source maps in dev mode for E2E coverage
  server: {
    sourcemapIgnoreList: false,
  },
})
