<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'rol', roles: ['administrador', 'encargado'] })
const sesion = useSesionStore()
const { $supabase } = useNuxtApp()
const negocio = ref<{ nombre: string, codigo_local: string } | null>(null)
onMounted(async () => {
  const { data } = await $supabase.from('negocio').select('nombre, codigo_local').maybeSingle()
  negocio.value = data
})
</script>

<template>
  <section class="flex flex-col gap-2">
    <h1 class="text-2xl font-semibold">{{ negocio?.nombre }}</h1>
    <p>Hola, {{ sesion.miembro?.apodo }}.</p>
    <p v-if="negocio">
      Código de local para tus empleados: <strong class="text-xl tracking-widest">{{ negocio.codigo_local }}</strong>
    </p>
    <p class="opacity-70">Empieza por las áreas (cocina, barra), después las mesas y la carta, y por último el equipo.</p>
  </section>
</template>
