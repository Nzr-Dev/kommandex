<script setup lang="ts">
const sesion = useSesionStore()
const enlaces = [
  { a: '/admin', t: 'Inicio' },
  { a: '/admin/areas', t: 'Áreas' },
  { a: '/admin/mesas', t: 'Mesas' },
  { a: '/admin/carta', t: 'Carta' },
  { a: '/admin/equipo', t: 'Equipo' },
  { a: '/admin/ajustes', t: 'Ajustes' }
]
const route = useRoute()
</script>

<template>
  <div class="min-h-dvh flex flex-col">
    <header class="flex items-center gap-3 p-3 border-b border-default">
      <BaseLogoKommandex :tamano="36" />
      <span class="font-semibold">Administración</span>
      <UButton class="ml-auto" variant="ghost" @click="sesion.salir()">Salir</UButton>
    </header>
    <nav class="flex gap-2 p-3 overflow-x-auto border-b border-default">
      <UButton
        v-for="e in enlaces" :key="e.a" :to="e.a" size="lg"
        :variant="route.path === e.a ? 'solid' : 'ghost'"
      >{{ e.t }}</UButton>
    </nav>
    <main class="flex-1 p-4 max-w-3xl w-full mx-auto flex flex-col gap-6">
      <slot />
    </main>
  </div>
</template>
