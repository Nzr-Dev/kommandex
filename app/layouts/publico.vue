<script setup lang="ts">
const sesion = useSesionStore()
const menuMovil = [
  [
    { label: 'Funciones', to: '/#funciones', icon: 'i-lucide-sparkles' },
    { label: 'Capturas', to: '/#capturas', icon: 'i-lucide-smartphone' },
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
        <nav class="hidden md:flex items-center gap-1 ml-6" aria-label="Secciones">
          <UButton to="/#funciones" variant="ghost" color="neutral">Funciones</UButton>
          <UButton to="/#capturas" variant="ghost" color="neutral">Capturas</UButton>
          <UButton to="/#planes" variant="ghost" color="neutral">Planes</UButton>
          <UButton to="/demo" variant="ghost" color="neutral">Demo</UButton>
        </nav>
        <div class="ml-auto flex items-center gap-2">
          <BaseTema />
          <template v-if="sesion.miembro">
            <UButton :to="destino.to" size="lg">{{ destino.texto }}</UButton>
          </template>
          <template v-else>
            <UButton to="/entrar" variant="outline" size="lg">Iniciar sesión</UButton>
            <UButton to="/registro" size="lg" class="hidden sm:inline-flex">Registrarse</UButton>
          </template>
          <UDropdownMenu :items="menuMovil" :content="{ align: 'end' }">
            <UButton class="md:hidden" color="neutral" variant="ghost" size="lg" icon="i-lucide-menu" aria-label="Menú" />
          </UDropdownMenu>
        </div>
      </div>
    </header>

    <main class="flex-1"><slot /></main>

    <footer class="bg-(--kx-marino) text-white mt-16 print:hidden">
      <div class="mx-auto max-w-6xl px-4 py-10 grid gap-8 sm:grid-cols-2 md:grid-cols-4">
        <div class="flex flex-col gap-3 md:col-span-2">
          <div class="flex items-center gap-2"><BaseLogoKommandex :tamano="32" /><span class="text-lg font-bold">Kommandex</span></div>
          <p class="text-white/70 max-w-sm">Comandas de hostelería en tiempo real: del móvil del camarero a la pantalla de cocina y barra, sin papel ni gritos.</p>
        </div>
        <div class="flex flex-col gap-2">
          <h2 class="font-semibold">Producto</h2>
          <NuxtLink to="/#funciones" class="text-white/70 hover:text-white">Funciones</NuxtLink>
          <NuxtLink to="/#capturas" class="text-white/70 hover:text-white">Capturas</NuxtLink>
          <NuxtLink to="/#planes" class="text-white/70 hover:text-white">Planes</NuxtLink>
          <NuxtLink to="/demo" class="text-white/70 hover:text-white">Probar la demo</NuxtLink>
        </div>
        <div class="flex flex-col gap-2">
          <h2 class="font-semibold">Tu cuenta</h2>
          <NuxtLink to="/entrar" class="text-white/70 hover:text-white">Iniciar sesión</NuxtLink>
          <NuxtLink to="/registro" class="text-white/70 hover:text-white">Crear un negocio</NuxtLink>
        </div>
      </div>
      <div class="border-t border-white/15">
        <p class="mx-auto max-w-6xl px-4 py-4 text-sm text-white/60">© {{ anio }} Kommandex · Proyecto de portfolio: no hay cobros ni facturación reales.</p>
      </div>
    </footer>
  </div>
</template>
