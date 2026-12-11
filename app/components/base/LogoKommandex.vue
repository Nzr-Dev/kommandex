<script setup lang="ts">
// Logo monocolor: toma el color del texto (currentColor).
// Blanco sobre marino, marino sobre blanco.
withDefaults(defineProps<{ tamano?: number }>(), { tamano: 40 })
</script>

<template>
  <img
    src="/logo/kommandex.svg"
    alt="Kommandex"
    :width="tamano"
    :height="tamano"
    class="dark:invert-0"
  >
</template>
