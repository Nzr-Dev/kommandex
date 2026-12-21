<script setup lang="ts">
import { alergenoPorId } from '~~/shared/alergenos'

// Bolita de color con el icono del alérgeno en blanco.
const props = withDefaults(defineProps<{ id: string, tamano?: number }>(), { tamano: 26 })
const a = computed(() => alergenoPorId(props.id))
</script>

<template>
  <span
    v-if="a" class="inline-grid place-items-center rounded-full text-white shrink-0 font-bold leading-none"
    :style="{ backgroundColor: a.color, width: `${tamano}px`, height: `${tamano}px`, fontSize: `${Math.round(tamano * 0.4)}px` }"
    role="img" :aria-label="a.nombre" :title="a.nombre"
  >
    <UIcon v-if="a.icono" :name="a.icono" :style="{ width: `${Math.round(tamano * 0.62)}px`, height: `${Math.round(tamano * 0.62)}px` }" />
    <template v-else>{{ a.texto }}</template>
  </span>
</template>
