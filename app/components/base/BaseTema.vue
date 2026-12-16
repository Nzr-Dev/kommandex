<script setup lang="ts">
// Interruptor claro/oscuro siempre visible. Solo se pinta en el navegador para no desajustar el HTML del servidor.
const { oscuro } = useTema()
</script>

<template>
  <ClientOnly>
    <USwitch
      v-model="oscuro" size="xl" unchecked-icon="i-lucide-sun" checked-icon="i-lucide-moon"
      :aria-label="oscuro ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'"
    />
    <template #fallback><span class="inline-block w-11 h-6" /></template>
  </ClientOnly>
</template>
