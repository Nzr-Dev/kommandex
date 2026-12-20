<script setup lang="ts">
const sesion = useSesionStore()
const menuMovil = [
  [
    { label: 'Ventajas', to: '/#ventajas', icon: 'i-lucide-badge-check' },
    { label: 'Funciones', to: '/#funciones', icon: 'i-lucide-sparkles' },
    { label: 'Capturas', to: '/#capturas', icon: 'i-lucide-smartphone' },
    { label: 'Guía de uso', to: '/#guia', icon: 'i-lucide-book-open' },
    { label: 'Planes', to: '/#planes', icon: 'i-lucide-receipt' },
    { label: 'Probar la demo', to: '/demo', icon: 'i-lucide-zap' }
  ]
]
const anio = new Date().getFullYear()
// El botón dice a dónde lleva según el perfil con el que se entró
const destino = computed(() => {
  const r = sesion.miembro?.rol
  return r === 'preparacion' ? { to: '/pantalla', texto: 'Ir a Preparación' }
    : r === 'camarero' ? { to: '/sala', texto: 'Ir a Sala' }
      : { to: '/admin', texto: 'Ir a Administración' }
})
</script>

<template>
  <div class="min-h-dvh flex flex-col bg-default">
    <header class="sticky top-0 z-30 bg-default/90 backdrop-blur border-b border-default">
      <div class="mx-auto max-w-6xl flex items-center gap-3 px-4 h-16">
        <NuxtLink to="/" class="flex items-center gap-2 text-navy-900 dark:text-white" aria-label="Kommandex, inicio">
          <BaseLogoKommandex :tamano="34" />
          <span class="text-xl font-bold tracking-tight">Kommandex</span>
        </NuxtLink>
        <nav class="hidden lg:flex items-center gap-1 ml-6" aria-label="Secciones">
          <UButton to="/#ventajas" variant="ghost" color="neutral">Ventajas</UButton>
          <UButton to="/#funciones" variant="ghost" color="neutral">Funciones</UButton>
          <UButton to="/#capturas" variant="ghost" color="neutral">Capturas</UButton>
          <UButton to="/#guia" variant="ghost" color="neutral">Guía</UButton>
          <UButton to="/#planes" variant="ghost" color="neutral">Planes</UButton>
          <!-- La demo es una acción (abre la app), no un apartado informativo: lleva fondo y icono -->
          <UButton to="/demo" variant="soft" color="primary" icon="i-lucide-zap" class="ml-2 font-semibold ring-1 ring-inset ring-navy-300">Probar la demo</UButton>
        </nav>
        <div class="ml-auto flex items-center gap-2">
          <BaseTema />
          <template v-if="sesion.miembro">
            <UButton :to="destino.to" size="lg">{{ destino.texto }}</UButton>
          </template>
          <template v-else>
            <UButton to="/entrar" variant="outline" size="lg" class="whitespace-nowrap"><span class="sm:hidden">Entrar</span><span class="hidden sm:inline">Iniciar sesión</span></UButton>
            <UButton to="/registro" size="lg" class="hidden sm:inline-flex">Registrarse</UButton>
          </template>
          <UDropdownMenu :items="menuMovil" :content="{ align: 'end' }">
            <UButton class="lg:hidden" color="neutral" variant="ghost" size="lg" icon="i-lucide-menu" aria-label="Menú" />
          </UDropdownMenu>
        </div>
      </div>
    </header>

    <main class="flex-1"><slot /></main>

    <footer class="bg-(--kx-marino) text-white mt-20 print:hidden">
      <div class="mx-auto max-w-6xl px-4 py-12 grid gap-8 md:grid-cols-[1.5fr_1fr_1fr]">
        <div class="flex flex-col gap-3">
          <div class="flex items-center gap-2"><BaseLogoKommandex :tamano="34" /><span class="text-xl font-bold">Kommandex</span></div>
          <p class="text-white/70 max-w-sm">Comandas de hostelería en tiempo real, del móvil del camarero a la pantalla de preparación.</p>
          <UButton to="/demo" color="neutral" variant="solid" class="w-fit bg-white text-navy-900 hover:bg-navy-100" trailing-icon="i-lucide-arrow-right">Probar la demo</UButton>
        </div>
        <nav class="flex flex-col gap-2" aria-label="Cuenta">
          <h2 class="font-semibold">Tu cuenta</h2>
          <NuxtLink to="/entrar" class="text-white/70 hover:text-white">Iniciar sesión</NuxtLink>
          <NuxtLink to="/registro" class="text-white/70 hover:text-white">Crear un negocio</NuxtLink>
          <NuxtLink to="/recuperar" class="text-white/70 hover:text-white">Recuperar contraseña</NuxtLink>
        </nav>
        <nav class="flex flex-col gap-2" aria-label="Información legal">
          <h2 class="font-semibold">Información</h2>
          <NuxtLink to="/aviso-legal" class="text-white/70 hover:text-white">Aviso legal</NuxtLink>
          <NuxtLink to="/privacidad" class="text-white/70 hover:text-white">Privacidad</NuxtLink>
        </nav>
      </div>
      <div class="border-t border-white/15">
        <p class="mx-auto max-w-6xl px-4 py-4 text-sm text-white/60 text-center">© {{ anio }} Kommandex · Proyecto de portfolio: no hay cobros ni facturación reales.</p>
      </div>
    </footer>
  </div>
</template>
