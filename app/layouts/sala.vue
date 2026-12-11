<script setup lang="ts">
// La hora, la batería y las notificaciones las muestra la barra de estado del sistema.
const sesion = useSesionStore()
const route = useRoute()
const { $supabase } = useNuxtApp()
const negocio = ref('')
onMounted(async () => {
  const { data } = await $supabase.from('negocio').select('nombre').maybeSingle()
  negocio.value = data?.nombre ?? ''
})
const enMesa = computed(() => route.path !== '/sala')
</script>

<template>
  <div class="min-h-dvh flex flex-col">
    <header class="grid grid-cols-[3rem_1fr_3rem] items-center p-2 border-b border-default">
      <UButton v-if="enMesa" to="/sala" variant="ghost" size="xl" aria-label="Volver">←</UButton>
      <span v-else />
      <h1 class="text-center font-semibold truncate text-[clamp(0.9rem,4vw,1.25rem)]">{{ negocio }}</h1>
      <span />
    </header>
    <main class="flex-1 p-3 w-full max-w-3xl mx-auto"><slot /></main>
    <nav class="sticky bottom-0 grid grid-cols-3 gap-2 p-2 border-t border-default bg-default">
      <UButton to="/sala" size="xl" variant="ghost" block>Mesas</UButton>
      <UButton to="/sala/reservas" size="xl" variant="ghost" block>Reservas</UButton>
      <UButton size="xl" variant="ghost" block @click="sesion.salir()">Salir</UButton>
    </nav>
  </div>
</template>
