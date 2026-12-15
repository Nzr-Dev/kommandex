<script setup lang="ts">
// La hora, la batería y las notificaciones las muestra la barra de estado del sistema.
const sesion = useSesionStore()
const route = useRoute()
const { puede } = usePermisos()

const cola = useColaEnvios()
const reintentar = () => { void cola.vaciar() }
let temporizador: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  cola.cargar()
  void cola.vaciar()
  window.addEventListener('online', reintentar)
  temporizador = setInterval(reintentar, 20_000)
})
onBeforeUnmount(() => {
  window.removeEventListener('online', reintentar)
  clearInterval(temporizador)
})

const atras = computed(() => (route.path === '/sala' || route.path === '/sala/reservas') ? undefined : { a: '/sala', texto: 'Mesas' })
const pestanas = computed(() => [
  { a: '/sala', t: 'Mesas', i: 'i-lucide-layout-grid', activa: route.path === '/sala' || route.path.startsWith('/sala/mesa') },
  { a: '/sala/reservas', t: 'Reservas', i: 'i-lucide-calendar-clock', activa: route.path === '/sala/reservas' },
  ...(puede('ventas.ver') ? [{ a: '/admin', t: 'Administración', i: 'i-lucide-settings', activa: false }] : [])
])
</script>

<template>
  <div class="min-h-dvh flex flex-col">
    <AppCabecera :titulo="sesion.negocio?.nombre ?? ''" :atras="atras" />
    <AppBannerDemo />
    <div v-if="cola.pendientes.value.length" class="border-b border-amber-500 bg-amber-500/10 p-2 text-sm flex flex-col gap-1" role="status">
      <div v-for="p in cola.pendientes.value" :key="p.id" class="flex items-center justify-between gap-2">
        <span>Mesa {{ p.mesa }}: {{ p.error ? `rechazada (${p.error})` : 'pendiente de enviar, sin conexión' }}</span>
        <UButton v-if="p.error" size="xs" variant="outline" @click="cola.descartar(p.id)">Descartar</UButton>
      </div>
    </div>
    <main class="flex-1 p-3 w-full max-w-3xl mx-auto"><slot /></main>
    <nav class="sticky bottom-0 grid gap-1 p-2 border-t border-default bg-default" :class="pestanas.length === 3 ? 'grid-cols-3' : 'grid-cols-2'" aria-label="Navegación de la sala">
      <UButton
        v-for="p in pestanas" :key="p.a" :to="p.a" size="xl" block :icon="p.i"
        :variant="p.activa ? 'solid' : 'ghost'" class="flex-col sm:flex-row gap-0.5 sm:gap-2 text-xs sm:text-base"
      >{{ p.t }}</UButton>
    </nav>
  </div>
</template>
