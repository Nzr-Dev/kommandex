<script setup lang="ts">
// Puntos de estado de una mesa: amarillo (en preparación), verde (listo) y rojo (tarda demasiado), con su cantidad.
defineProps<{ puntos: { amarillo: number, verde: number, rojo: number } }>()
</script>

<template>
  <span class="flex gap-0.5 pointer-events-none" aria-label="Estado de los pedidos">
    <span v-if="puntos.rojo" class="min-w-5 h-5 px-1 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center" title="Tarda demasiado">{{ puntos.rojo }}</span>
    <span v-if="puntos.amarillo" class="min-w-5 h-5 px-1 rounded-full bg-amber-400 text-black text-[11px] font-bold flex items-center justify-center" title="En preparación">{{ puntos.amarillo }}</span>
    <span v-if="puntos.verde" class="min-w-5 h-5 px-1 rounded-full bg-green-600 text-white text-[11px] font-bold flex items-center justify-center" title="Listo para servir">{{ puntos.verde }}</span>
  </span>
</template>
