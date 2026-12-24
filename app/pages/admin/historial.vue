<script setup lang="ts">
import type { Resumen } from '~/components/admin/AdminResumen.vue'

definePageMeta({ layout: 'admin', middleware: 'rol', roles: ['administrador', 'encargado'] })
interface Fila extends Resumen { jornada_id: string, jornada: { apertura: string, cierre: string } }
interface Detalle { id: string, cerrada_en: string, cuenta_mesa: { mesa: { numero: string } | null }[], comanda: { linea: { nombre: string, cantidad: number, precio: number, estado: string }[] }[] }

const { $supabase } = useNuxtApp()
const hoy = new Date()
const hace30 = new Date(hoy.getTime() - 30 * 86400000)
const iso = (d: Date) => d.toISOString().slice(0, 10)
const desde = ref(iso(hace30))
const hasta = ref(iso(hoy))
const filas = ref<Fila[]>([])
const abierta = ref<Fila | null>(null)
const detalle = ref<Detalle[]>([])
const error = ref('')

const cargar = async () => {
  const { data, error: e } = await $supabase.from('resumen_diario')
    .select('*, jornada!inner(apertura, cierre)')
    .gte('jornada.apertura', `${desde.value}T00:00:00`).lte('jornada.apertura', `${hasta.value}T23:59:59`)
  error.value = e?.message ?? ''
  filas.value = ((data ?? []) as unknown as Fila[]).sort((a, b) => b.jornada.apertura.localeCompare(a.jornada.apertura))
  abierta.value = null
}
onMounted(cargar)

const totalRango = computed(() => filas.value.reduce((s, f) => s + Number(f.total), 0))
const cuentasRango = computed(() => filas.value.reduce((s, f) => s + f.cuentas, 0))

const abrir = async (f: Fila) => {
  abierta.value = f
  const { data } = await $supabase.from('cuenta')
    .select('id, cerrada_en, cuenta_mesa(mesa(numero)), comanda(linea(nombre, cantidad, precio, estado))')
    .eq('estado', 'cerrada').gte('cerrada_en', f.jornada.apertura).lte('cerrada_en', f.jornada.cierre).order('cerrada_en')
  detalle.value = (data ?? []) as unknown as Detalle[]
}
const mesasDe = (c: Detalle) => c.cuenta_mesa.map(x => x.mesa?.numero).filter(Boolean).join('+')
const totalCuenta = (c: Detalle) => c.comanda.flatMap(x => x.linea).filter(l => l.estado !== 'anulada').reduce((s, l) => s + Number(l.precio) * l.cantidad, 0)

const imprimir = () => window.print()
const exportarResumen = () => {
  const cab = ['Fecha', 'Apertura', 'Cierre', 'Cuentas', 'Total (€)']
  const f = filas.value.map(x => [fechaCorta(x.jornada.apertura), horaCorta(x.jornada.apertura), horaCorta(x.jornada.cierre), x.cuentas, Number(x.total)])
  descargar(`kommandex-resumen-${desde.value}_${hasta.value}.csv`, aCsv([cab, ...f]))
}
const exportarProductos = () => {
  const cab = ['Fecha', 'Producto', 'Cantidad', 'Importe (€)']
  const f = filas.value.flatMap(x => Object.entries(x.por_producto).map(([n, v]) => [fechaCorta(x.jornada.apertura), n, Number(v.cantidad), Number(v.importe)]))
  descargar(`kommandex-productos-${desde.value}_${hasta.value}.csv`, aCsv([cab, ...f]))
}
const exportarDetalle = () => {
  if (!abierta.value) return
  const cab = ['Cuenta cerrada', 'Mesa', 'Cantidad', 'Producto', 'Precio (€)', 'Estado']
  const f = detalle.value.flatMap(c => c.comanda.flatMap(co => co.linea.map(l => [horaCorta(c.cerrada_en), mesasDe(c), l.cantidad, l.nombre, Number(l.precio), l.estado])))
  descargar(`kommandex-detalle-${fechaCorta(abierta.value.jornada.apertura).replaceAll('/', '-')}.csv`, aCsv([cab, ...f]))
}
</script>

<template>
  <section class="flex flex-col gap-4">
    <h1 class="text-2xl font-semibold">Historial de ventas</h1>
    <p class="opacity-70 print:hidden">El resumen de cada jornada se guarda para siempre. Una venta es una cuenta cerrada.</p>

    <form class="grid grid-cols-2 gap-2 print:hidden" @submit.prevent="cargar">
      <UInput v-model="desde" type="date" size="xl" />
      <UInput v-model="hasta" type="date" size="xl" />
      <UButton type="submit" size="xl" block class="col-span-2">Ver</UButton>
    </form>
    <p v-if="error" class="text-red-600" role="alert">{{ error }}</p>

    <div v-if="filas.length" class="flex flex-col gap-3">
      <div class="flex justify-between text-lg font-semibold"><span>{{ filas.length }} jornadas · {{ cuentasRango }} cuentas</span><span>{{ euros(totalRango) }}</span></div>
      <div class="flex flex-wrap gap-2 print:hidden">
        <UButton variant="outline" size="lg" @click="exportarResumen">CSV resumen</UButton>
        <UButton variant="outline" size="lg" @click="exportarProductos">CSV productos</UButton>
        <UButton variant="outline" size="lg" @click="imprimir">PDF / imprimir</UButton>
      </div>
      <ul class="flex flex-col gap-2">
        <li v-for="f in filas" :key="f.jornada_id">
          <button type="button" class="w-full min-h-14 kx-tarjeta border border-default rounded-xl p-3 flex items-center justify-between text-left" @click="abrir(f)">
            <span>{{ fechaCorta(f.jornada.apertura) }} · {{ horaCorta(f.jornada.apertura) }}–{{ horaCorta(f.jornada.cierre) }}</span>
            <span class="font-semibold">{{ euros(f.total) }}</span>
          </button>
          <div v-if="abierta?.jornada_id === f.jornada_id" class="p-3 flex flex-col gap-4">
            <AdminResumen :resumen="f" />
            <div class="flex flex-col gap-1">
              <div class="flex items-center justify-between">
                <h3 class="font-medium">Cuentas cerradas ({{ detalle.length }})</h3>
                <UButton v-if="detalle.length" variant="outline" size="md" class="print:hidden" @click="exportarDetalle">CSV detalle</UButton>
              </div>
              <div v-for="c in detalle" :key="c.id" class="flex justify-between"><span>{{ horaCorta(c.cerrada_en) }} · mesa {{ mesasDe(c) }}</span><span class="tabular-nums">{{ euros(totalCuenta(c)) }}</span></div>
              <p v-if="!detalle.length" class="opacity-70">El detalle ya no está disponible.</p>
            </div>
          </div>
        </li>
      </ul>
    </div>
    <p v-else class="opacity-70 text-center">No hay jornadas cerradas en estas fechas.</p>
  </section>
</template>
