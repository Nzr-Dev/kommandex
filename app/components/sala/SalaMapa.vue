<script setup lang="ts">
export interface ItemMapa {
  mesaId: string, numero: string, x: number, y: number, ancho: number, alto: number
  forma: 'cuadrada' | 'redonda' | 'rectangular'
  ocupada: boolean, avisos: number, grupo: string | null, seleccionada: boolean
}
const props = defineProps<{ items: ItemMapa[] }>()
const emit = defineEmits<{ tocar: [mesaId: string] }>()

// La mesa tocada queda resaltada al instante, antes de que se abra su cuenta
const pulsada = ref<string | null>(null)
const tocar = (id: string) => {
  pulsada.value = id
  emit('tocar', id)
  setTimeout(() => { if (pulsada.value === id) pulsada.value = null }, 1500)
}

// Líneas entre las mesas juntadas en una misma cuenta
const lineas = computed(() => {
  const porGrupo = new Map<string, ItemMapa[]>()
  for (const i of props.items.filter(x => x.grupo)) porGrupo.set(i.grupo!, [...(porGrupo.get(i.grupo!) ?? []), i])
  return [...porGrupo.values()].filter(g => g.length > 1).flatMap(g => g.slice(1).map((m, k) => ({ a: g[k]!, b: m })))
})
// El plano es 4:3: una mesa redonda necesita más alto en porcentaje para verse circular
const alto = (i: ItemMapa) => (i.forma === 'redonda' ? i.ancho * 4 / 3 : i.alto)
const estilo = (i: ItemMapa) => ({
  left: `${i.x - i.ancho / 2}%`, top: `${i.y - alto(i) / 2}%`, width: `${i.ancho}%`, height: `${alto(i)}%`
})
</script>

<template>
  <div class="relative w-full aspect-[4/3] rounded-xl border border-default bg-elevated/30 overflow-hidden select-none touch-manipulation">
    <svg class="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <line
        v-for="(l, k) in lineas" :key="k" :x1="l.a.x" :y1="l.a.y" :x2="l.b.x" :y2="l.b.y"
        stroke="#1e5fbf" stroke-width="3" stroke-linecap="round" vector-effect="non-scaling-stroke"
      />
    </svg>
    <button
      v-for="i in items" :key="i.mesaId" type="button"
      class="absolute flex items-center justify-center text-sm font-semibold border-2 min-w-9 min-h-9 transition-transform active:scale-95"
      :class="[
        i.forma === 'redonda' ? 'rounded-full' : 'rounded-lg',
        i.ocupada ? 'bg-navy-700 text-white border-navy-700' : 'bg-default border-navy-200',
        i.seleccionada ? 'ring-4 ring-amber-400 scale-105' : '',
        pulsada === i.mesaId && !i.seleccionada ? 'ring-4 ring-sky-400 scale-105 border-sky-500' : ''
      ]"
      :style="estilo(i)" :aria-label="`Mesa ${i.numero}`" @click="tocar(i.mesaId)"
    >
      {{ i.numero }}
      <span v-if="i.seleccionada" class="absolute -top-2 -left-2 size-6 rounded-full bg-amber-400 text-navy-950 text-xs flex items-center justify-center" aria-hidden="true">✓</span>
      <span v-if="i.avisos" class="absolute -top-2 -right-2 size-6 rounded-full bg-green-600 text-white text-xs flex items-center justify-center">{{ i.avisos }}</span>
    </button>
  </div>
</template>
