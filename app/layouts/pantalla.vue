<script setup lang="ts">
// Pantalla de Preparación: reloj propio y grande en un espacio reservado.
const sesion = useSesionStore()
</script>

<template>
  <div class="min-h-dvh flex flex-col bg-[#0b1f3a] text-white">
    <header class="flex items-center gap-4 px-4 py-2 border-b border-white/20">
      <BaseLogoKommandex :tamano="44" />
      <span class="text-lg font-semibold">{{ sesion.miembro?.apodo }}</span>
      <UButton class="ml-auto" variant="ghost" color="neutral" @click="sesion.salir()">Salir</UButton>
      <div class="min-w-40 text-right" aria-label="Hora actual"><BaseReloj grande /></div>
    </header>
    <main class="flex-1 p-4"><slot /></main>
  </div>
</template>
