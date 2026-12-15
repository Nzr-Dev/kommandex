<script setup lang="ts">
// Pantalla de Preparación: reloj propio y grande en un espacio reservado.
const sesion = useSesionStore()
</script>

<template>
  <div class="min-h-dvh flex flex-col">
    <AppCabecera :titulo="`Preparación · ${sesion.miembro?.apodo ?? ''}`">
      <template #derecha>
        <div class="min-w-36 text-right pr-2" aria-label="Hora actual"><BaseReloj grande /></div>
      </template>
    </AppCabecera>
    <AppBannerDemo />
    <main class="flex-1 p-4"><slot /></main>
  </div>
</template>
