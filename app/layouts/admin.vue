<script setup lang="ts">
const sesion = useSesionStore()
const { puede } = usePermisos()
const todos = [
  { a: '/admin', t: 'Inicio', p: null },
  { a: '/admin/jornada', t: 'Jornada', p: 'ventas.ver' },
  { a: '/admin/historial', t: 'Historial', p: 'ventas.ver' },
  { a: '/admin/areas', t: 'Áreas', p: 'ajustes.editar' },
  { a: '/admin/mesas', t: 'Mesas', p: 'ajustes.editar' },
  { a: '/admin/salon', t: 'Mapa', p: 'mapa.editar' },
  { a: '/admin/carta', t: 'Carta', p: 'carta.editar' },
  { a: '/admin/inventario', t: 'Inventario', p: 'inventario.gestionar' },
  { a: '/sala/reservas', t: 'Reservas', p: 'reservas.gestionar' },
  { a: '/admin/equipo', t: 'Equipo', p: 'equipo.gestionar' },
  { a: '/admin/ajustes', t: 'Ajustes', p: 'ajustes.editar' }
] as const
const enlaces = computed(() => todos.filter(e => !e.p || puede(e.p)))
const route = useRoute()
</script>

<template>
  <div class="min-h-dvh flex flex-col">
    <header class="flex items-center gap-3 p-3 border-b border-default print:hidden">
      <BaseLogoKommandex :tamano="36" />
      <span class="font-semibold">Administración</span>
      <UButton class="ml-auto" variant="ghost" @click="sesion.salir()">Salir</UButton>
    </header>
    <nav class="flex gap-2 p-3 overflow-x-auto border-b border-default print:hidden">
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
