import { defineConfig, devices } from '@playwright/test'

// Las pruebas e2e no necesitan un Supabase real: usan una dirección ficticia y comprueban
// las páginas públicas, las redirecciones por sesión y que nada se desborde en móvil/tablet.
// Antes de lanzarlas: pnpm build  (y una vez, pnpm exec playwright install chromium)
const PUERTO = 3100
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${PUERTO}`,
    launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}
  },
  projects: [
    { name: 'movil', use: { ...devices['Pixel 7'] } },
    { name: 'tablet', use: { viewport: { width: 820, height: 1180 }, hasTouch: true } }
  ],
  webServer: {
    command: 'node .output/server/index.mjs',
    url: `http://127.0.0.1:${PUERTO}`,
    reuseExistingServer: true,
    timeout: 60_000,
    env: {
      PORT: String(PUERTO),
      HOST: '127.0.0.1',
      NUXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:9',
      NUXT_PUBLIC_SUPABASE_ANON_KEY: 'clave-ficticia',
      NUXT_SUPABASE_SERVICE_KEY: 'clave-ficticia',
      NUXT_PIN_SECRET: 'secreto-de-pruebas'
    }
  }
})
