<script setup lang="ts">
export interface Resumen {
  total: number | string
  cuentas: number
  por_hora: Record<string, number>
  por_producto: Record<string, { cantidad: number, importe: number }>
  por_camarero: Record<string, number>
  por_zona: Record<string, number>
  por_area: Record<string, number>
}
const props = defineProps<{ resumen: Resumen }>()

const total = computed(() => Number(props.resumen.total))
const horas = computed(() => {
  const e = Object.entries(props.resumen.por_hora).map(([h, v]) => ({ h, v: Number(v) })).sort((a, b) => a.h.localeCompare(b.h))
  const max = Math.max(1, ...e.map(x => x.v))
  return e.map(x => ({ ...x, ancho: Math.round((x.v / max) * 100) }))
})
const productos = computed(() => Object.entries(props.resumen.por_producto)
  .map(([n, v]) => ({ n, cantidad: Number(v.cantidad), importe: Number(v.importe) })).sort((a, b) => b.importe - a.importe))
const lista = (o: Record<string, number>) => Object.entries(o).map(([n, v]) => ({ n, v: Number(v) })).sort((a, b) => b.v - a.v)
</script>

<template>
  <div class="flex flex-col gap-5">
    <div class="grid grid-cols-3 gap-2 text-center">
      <div class="kx-tarjeta border border-default rounded-xl p-3"><div class="text-sm opacity-70">Ventas</div><div class="text-2xl font-semibold">{{ euros(total) }}</div></div>
      <div class="kx-tarjeta border border-default rounded-xl p-3"><div class="text-sm opacity-70">Cuentas</div><div class="text-2xl font-semibold">{{ resumen.cuentas }}</div></div>
      <div class="kx-tarjeta border border-default rounded-xl p-3"><div class="text-sm opacity-70">Media</div><div class="text-2xl font-semibold">{{ resumen.cuentas ? euros(total / resumen.cuentas) : '—' }}</div></div>
    </div>

    <section v-if="horas.length" class="flex flex-col gap-1">
      <h3 class="font-medium">Por hora</h3>
      <div v-for="x in horas" :key="x.h" class="flex items-center gap-2">
        <span class="w-10 tabular-nums">{{ x.h }}h</span>
        <div class="flex-1 h-5 rounded bg-blue-100 dark:bg-blue-950"><div class="h-5 rounded bg-blue-600" :style="{ width: `${x.ancho}%` }" /></div>
        <span class="w-24 text-right tabular-nums">{{ euros(x.v) }}</span>
      </div>
    </section>

    <section v-if="productos.length" class="flex flex-col gap-1">
      <h3 class="font-medium">Por producto</h3>
      <div v-for="p in productos" :key="p.n" class="flex justify-between gap-2"><span class="flex-1">{{ p.cantidad }} × {{ p.n }}</span><span class="tabular-nums">{{ euros(p.importe) }}</span></div>
    </section>

    <div class="grid sm:grid-cols-3 gap-4">
      <section class="flex flex-col gap-1">
        <h3 class="font-medium">Por camarero</h3>
        <div v-for="x in lista(resumen.por_camarero)" :key="x.n" class="flex justify-between"><span>{{ x.n }}</span><span class="tabular-nums">{{ euros(x.v) }}</span></div>
      </section>
      <section class="flex flex-col gap-1">
        <h3 class="font-medium">Por zona</h3>
        <div v-for="x in lista(resumen.por_zona)" :key="x.n" class="flex justify-between"><span>{{ x.n }}</span><span class="tabular-nums">{{ euros(x.v) }}</span></div>
      </section>
      <section class="flex flex-col gap-1">
        <h3 class="font-medium">Por área</h3>
        <div v-for="x in lista(resumen.por_area)" :key="x.n" class="flex justify-between"><span>{{ x.n }}</span><span class="tabular-nums">{{ euros(x.v) }}</span></div>
      </section>
    </div>
  </div>
</template>
