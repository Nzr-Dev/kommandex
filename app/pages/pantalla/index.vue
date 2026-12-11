<script setup lang="ts">
definePageMeta({ middleware: 'rol', roles: ['preparacion', 'encargado', 'administrador'] })
const sesion = useSesionStore()
</script>

<template>
  <main class="min-h-dvh flex flex-col items-center justify-center gap-4 p-4">
    <h1 class="text-2xl font-semibold">Preparación</h1>
    <p>{{ sesion.miembro?.apodo }}</p>
    <UButton size="xl" variant="outline" @click="sesion.salir()">Salir</UButton>
  </main>
</template>
