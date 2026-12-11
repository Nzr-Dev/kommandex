<script setup lang="ts">
// Logo monocolor: toma el color del texto que lo rodea.
// Marino sobre blanco, blanco sobre marino.
withDefaults(defineProps<{ tamano?: number }>(), { tamano: 40 })
</script>

<template>
  <span
    role="img"
    aria-label="Kommandex"
    class="inline-block shrink-0 bg-current"
    :style="{
      width: `${tamano}px`,
      height: `${tamano}px`,
      maskImage: 'url(/logo/kommandex.svg)',
      WebkitMaskImage: 'url(/logo/kommandex.svg)',
      maskSize: 'contain',
      WebkitMaskSize: 'contain',
      maskRepeat: 'no-repeat',
      WebkitMaskRepeat: 'no-repeat',
      maskPosition: 'center',
      WebkitMaskPosition: 'center'
    }"
  />
</template>
