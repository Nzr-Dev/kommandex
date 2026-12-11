<script setup lang="ts">
withDefaults(defineProps<{ grande?: boolean }>(), { grande: false })
const ahora = useAhora()
const hora = computed(() => new Date(ahora.value).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }))
</script>

<template>
  <time :class="grande ? 'text-6xl font-bold tabular-nums' : 'text-lg font-semibold tabular-nums'">{{ hora }}</time>
</template>
