import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    // The shared on-disk module cache (node_modules/.vitest-cache) gave
    // intermittent "Vitest failed to find the runner" failures on Windows
    // right after files changed. The suite is small, so it gains nothing.
    fsModuleCache: false,
  },
})
