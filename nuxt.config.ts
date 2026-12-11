// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  modules: ['@nuxt/ui', '@nuxt/eslint', '@pinia/nuxt', '@nuxtjs/i18n', '@vite-pwa/nuxt'],
  css: ['~/assets/css/main.css'],
  app: {
    head: {
      htmlAttrs: { lang: 'es' },
      meta: [{ name: 'theme-color', content: '#0b1f3a' }],
      link: [{ rel: 'apple-touch-icon', href: '/icons/apple-touch-icon.png' }]
    }
  },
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
      start_url: '/',
      orientation: 'any',
      icons: [
        { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
      ]
    },
    generateSW: { navigateFallback: '/' },
    devOptions: { enabled: false }
  },
  typescript: { strict: true }
})
