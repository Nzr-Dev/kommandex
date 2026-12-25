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
  { a: '/admin/carta-publica', t: 'Carta pública', p: 'carta.editar' },
  { a: '/admin/carta-aspecto', t: 'Aspecto', p: 'ajustes.editar' },
  { a: '/admin/inventario', t: 'Inventario', p: 'inventario.gestionar', i: true },
  { a: '/admin/papel', t: 'Papel', p: 'papel.registrar' },
  { a: '/admin/reservas', t: 'Reservas', p: 'reservas.gestionar' },
  { a: '/admin/equipo', t: 'Equipo', p: 'equipo.gestionar' },
  { a: '/admin/datos', t: 'Datos', p: 'equipo.gestionar', solo: true },
  { a: '/admin/ajustes', t: 'Ajustes', p: 'ajustes.editar' }
] as const
// El inventario es opcional: si el local no lo usa, no aparece
const enlaces = computed(() => todos.filter(e => (!e.p || puede(e.p)) && (!('i' in e) || sesion.negocio?.inventario_activo) && (!('solo' in e) || sesion.miembro?.rol === 'administrador')))
const route = useRoute()
</script>

<template>
  <div class="min-h-dvh flex flex-col">
    <AppCabecera :titulo="sesion.negocio?.nombre ? `Administración · ${sesion.negocio.nombre}` : 'Administración'">
      <template #derecha>
        <UButton to="/sala" color="neutral" variant="ghost" icon="i-lucide-layout-grid" class="hidden sm:inline-flex text-white hover:bg-white/15" size="lg">Sala</UButton>
      </template>
    </AppCabecera>
    <AppBannerDemo />
    <AppAvisoJornada />
    <nav class="flex gap-2 p-3 overflow-x-auto border-b border-default print:hidden" aria-label="Secciones de administración">
      <UButton
        v-for="e in enlaces" :key="e.a" :to="e.a" size="lg" class="shrink-0"
        :variant="route.path === e.a ? 'solid' : 'ghost'"
      >{{ e.t }}</UButton>
    </nav>
    <main class="flex-1 p-4 max-w-3xl w-full mx-auto flex flex-col gap-6">
      <slot />
    </main>
  </div>
</template>
