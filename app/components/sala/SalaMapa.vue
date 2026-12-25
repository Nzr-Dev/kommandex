<script setup lang="ts">
import type { MarcaGrupo } from '~/utils/gruposMesa'
export interface ItemMapa {
  mesaId: string, numero: string, x: number, y: number, ancho: number, alto: number
  forma: 'cuadrada' | 'redonda' | 'rectangular', angulo: number
  ocupada: boolean, avisos: number, puntos: { amarillo: number, verde: number, rojo: number } | null, grupo: MarcaGrupo | null, seleccionada: boolean
}
export interface SeparadorMapa { id: string, x: number, y: number, largo: number, angulo: number }
defineProps<{ items: ItemMapa[], separadores?: SeparadorMapa[] }>()
const emit = defineEmits<{ tocar: [mesaId: string] }>()
const { vibrar } = useVibracion()

// La mesa tocada queda resaltada al instante, antes de que se abra su cuenta
const pulsada = ref<string | null>(null)
const tocar = (id: string) => {
  vibrar(25)
  pulsada.value = id
  emit('tocar', id)
  setTimeout(() => { if (pulsada.value === id) pulsada.value = null }, 1500)
}

// El plano es 4:3: una mesa redonda necesita más alto en porcentaje para verse circular
const alto = (i: ItemMapa) => (i.forma === 'redonda' ? i.ancho * 4 / 3 : i.alto)
// Siempre dentro del plano, con un pequeño margen para las insignias de los bordes
const estilo = (i: ItemMapa) => {
  const h = alto(i)
  const izq = Math.min(100 - i.ancho - 2, Math.max(2, i.x - i.ancho / 2))
  const arr = Math.min(100 - h - 3, Math.max(3, i.y - h / 2))
  return { left: `${izq}%`, top: `${arr}%`, width: `${i.ancho}%`, height: `${h}%`, rotate: `${i.angulo}deg` }
}
// El texto y las insignias giran al revés para que se lean siempre derechos
const derecho = (i: ItemMapa) => ({ rotate: `${-i.angulo}deg` })
const estiloSeparador = (s: SeparadorMapa) => ({ left: `${s.x - s.largo / 2}%`, top: `${s.y}%`, width: `${s.largo}%`, rotate: `${s.angulo}deg` })
</script>

<template>
  <div class="relative w-full aspect-[4/3] rounded-xl border border-default bg-elevated/30 overflow-hidden select-none touch-manipulation">
    <!-- Separadores: paredes, barandillas o mamparas que dividen el salón -->
    <div
      v-for="d in separadores ?? []" :key="d.id" class="absolute h-1.5 -mt-[3px] rounded-full bg-slate-500 dark:bg-slate-400 pointer-events-none"
      :style="estiloSeparador(d)" aria-hidden="true"
    />
    <button
      v-for="i in items" :key="i.mesaId" type="button"
      class="absolute flex items-center justify-center text-sm font-semibold border-2 min-w-9 min-h-9 transition-transform active:scale-95"
      :class="[
        i.forma === 'redonda' ? 'rounded-full' : 'rounded-lg',
        i.ocupada ? 'bg-navy-700 text-white border-navy-700' : 'bg-default border-navy-200',
        i.grupo && !i.seleccionada ? `ring-4 ${i.grupo.anillo}` : '',
        i.seleccionada ? 'ring-4 ring-amber-400 scale-105' : '',
        pulsada === i.mesaId && !i.seleccionada ? 'ring-4 ring-sky-400 scale-105 border-sky-500' : ''
      ]"
      :style="estilo(i)" :aria-label="`Mesa ${i.numero}`" @click="tocar(i.mesaId)"
    >
      <span :style="derecho(i)">{{ i.numero }}</span>
      <span v-if="i.seleccionada" :style="derecho(i)" class="absolute -top-2 -left-2 size-6 rounded-full bg-amber-400 text-navy-950 text-xs flex items-center justify-center" aria-hidden="true">✓</span>
      <span v-if="i.grupo" :style="derecho(i)" class="absolute -bottom-2 -left-2 size-6 rounded-full text-white text-xs font-bold flex items-center justify-center" :class="i.grupo.fondo" :aria-label="`Grupo ${i.grupo.letra}`">{{ i.grupo.letra }}</span>
      <SalaPuntos v-if="i.puntos" :puntos="i.puntos" :style="derecho(i)" class="absolute -top-2 -right-2" />
    </button>
  </div>
</template>
