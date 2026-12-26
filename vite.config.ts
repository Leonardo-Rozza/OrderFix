import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react-swc'
import tailwindcss from '@tailwindcss/vite'
import { sourceMaps, versionMeta } from './vite/release.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), versionMeta(process.env), sourceMaps(process.env)],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    css: false,
    // Since Vitest 4, restoreMocks only covers spies: mockReset clears the vi.fn() of module mocks between tests.
    mockReset: true,
    restoreMocks: true,
    // Vitest solo corre los unit/integration de src; los E2E de e2e/ son de Playwright.
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
  },
  build: {
    rollupOptions: {
      output: {
        // Separar dependencias grandes del bundle de la app para mejorar el cacheo.
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-dom/client', 'react-router'],
          'data-vendor': ['@tanstack/react-query', 'axios'],
          // zod valida respuestas desde el arranque; los formularios se cargan con cada pantalla.
          'zod-vendor': ['zod'],
          'form-vendor': ['react-hook-form', '@hookform/resolvers'],
          'sentry-vendor': ['@sentry/react'],
        },
      },
    },
  },
})
