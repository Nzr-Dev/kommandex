<script setup lang="ts">
const sesion = useSesionStore()
</script>

<template>
  <div v-if="sesion.negocio?.es_demo" class="bg-navy-100 text-navy-900 text-sm px-3 py-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 print:hidden" role="status">
    <span><strong>Demo:</strong> los datos son ficticios y se reinician solos.</span>
    <NuxtLink to="/demo" class="underline font-semibold">Cambiar de perfil</NuxtLink>
    <button type="button" class="underline font-semibold" @click="sesion.salir()">Salir de la demo</button>
  </div>
</template>
