// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  modules: ['@nuxt/ui', '@nuxt/eslint', '@pinia/nuxt', '@nuxtjs/i18n', '@vite-pwa/nuxt'],
  css: ['~/assets/css/main.css'],
  colorMode: { preference: 'system', fallback: 'light' },
  i18n: {
    defaultLocale: 'es',
    strategy: 'no_prefix',
    locales: [{ code: 'es', language: 'es-ES', name: 'Español', file: 'es.json' }]
  },
  runtimeConfig: {
    supabaseServiceKey: '',
    pinSecret: '',
    cronSecret: '',
    public: {
      supabaseUrl: '',
      supabaseAnonKey: ''
    }
  },
  pwa: {
    registerType: 'autoUpdate',
    manifest: {
      name: 'Kommandex',
      short_name: 'Kommandex',
      description: 'Comandas de hostelería en tiempo real',
      lang: 'es',
      display: 'standalone',
      theme_color: '#0b1f3a',
      background_color: '#0b1f3a',
      icons: [{ src: '/logo/kommandex.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }]
    },
    generateSW: { navigateFallback: '/' },
    devOptions: { enabled: false }
  },
  typescript: { strict: true }
})
