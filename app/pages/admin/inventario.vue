<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'rol', roles: ['administrador', 'encargado'] })
interface Articulo { id: string, nombre: string, unidad: string, existencias: number, minimo: number }
interface Mov { id: string, tipo: string, cantidad: number, motivo: string | null, creado_en: string, articulo: { nombre: string, unidad: string } | null }

const { $supabase } = useNuxtApp()
const sesion = useSesionStore()
const articulos = ref<Articulo[]>([])
const movs = ref<Mov[]>([])
const nuevo = reactive({ nombre: '', unidad: 'ud', existencias: '0', minimo: '0' })
const cantidades = reactive<Record<string, string>>({})
const error = ref('')

const cargar = async () => {
  const [a, m] = await Promise.all([
    $supabase.from('articulo').select('*').order('nombre'),
    $supabase.from('movimiento').select('id, tipo, cantidad, motivo, creado_en, articulo(nombre, unidad)').order('creado_en', { ascending: false }).limit(30)
  ])
  articulos.value = ((a.data ?? []) as Articulo[]).map(x => ({ ...x, existencias: Number(x.existencias), minimo: Number(x.minimo) }))
  movs.value = (m.data ?? []) as unknown as Mov[]
}
onMounted(cargar)

const bajo = (a: Articulo) => a.existencias <= a.minimo
const num = (v: string | undefined) => Number((v ?? '').replace(',', '.'))

const crear = async () => {
  if (!nuevo.nombre.trim()) return
  const { data, error: e } = await $supabase.from('articulo').insert({
    negocio_id: sesion.miembro?.negocio_id, nombre: nuevo.nombre.trim(), unidad: nuevo.unidad.trim() || 'ud', existencias: 0, minimo: num(nuevo.minimo) || 0
  }).select('id').single()
  error.value = e?.message ?? ''
  if (data && num(nuevo.existencias) > 0) await $supabase.rpc('mover_stock', { p_articulo: data.id, p_tipo: 'ajuste', p_cantidad: num(nuevo.existencias), p_motivo: 'stock inicial' })
  if (!e) Object.assign(nuevo, { nombre: '', existencias: '0', minimo: '0' })
  await cargar()
}
const mover = async (a: Articulo, tipo: 'entrada' | 'salida' | 'ajuste') => {
  const c = num(cantidades[a.id])
  if (Number.isNaN(c) || (tipo !== 'ajuste' && c <= 0) || cantidades[a.id] === undefined || cantidades[a.id] === '') return
  const { error: e } = await $supabase.rpc('mover_stock', {
    p_articulo: a.id, p_tipo: tipo, p_cantidad: c, p_motivo: tipo === 'entrada' ? 'entrada' : tipo === 'salida' ? 'merma' : 'recuento'
  })
  error.value = e?.message ?? ''
  cantidades[a.id] = ''
  await cargar()
}
const ajustes = async (a: Articulo, cambios: Partial<Articulo>) => {
  const { error: e } = await $supabase.from('articulo').update(cambios).eq('id', a.id)
  error.value = e?.message ?? ''
  await cargar()
}
const borrar = async (a: Articulo) => {
  if (!window.confirm(`¿Borrar ${a.nombre} y su historial?`)) return
  await $supabase.from('articulo').delete().eq('id', a.id)
  await cargar()
}
const fmt = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',')
</script>

<template>
  <div class="flex flex-col gap-6">
    <section class="flex flex-col gap-4">
      <h1 class="text-2xl font-semibold">Inventario</h1>
      <p class="opacity-70">Cada comanda descuenta los artículos de sus productos (se enlazan en Carta). Anular una línea devuelve el stock. Nunca se bloquea el servicio por falta de stock.</p>
      <form class="grid grid-cols-2 gap-2" @submit.prevent="crear">
        <UInput v-model="nuevo.nombre" size="xl" placeholder="Artículo" class="col-span-2" />
        <UInput v-model="nuevo.unidad" size="xl" placeholder="Unidad (ud, kg, l)" />
        <UInput v-model="nuevo.existencias" size="xl" inputmode="decimal" placeholder="Existencias" />
        <UInput v-model="nuevo.minimo" size="xl" inputmode="decimal" placeholder="Mínimo (aviso)" />
        <UButton type="submit" size="xl" block>Añadir</UButton>
      </form>
      <p v-if="error" class="text-red-600" role="alert">{{ error }}</p>
    </section>

    <ul class="flex flex-col gap-3">
      <li v-for="a in articulos" :key="a.id" class="border rounded-xl p-3 flex flex-col gap-2" :class="bajo(a) ? 'border-amber-500' : 'border-default'">
        <div class="flex items-center gap-2">
          <strong class="flex-1">{{ a.nombre }}</strong>
          <span class="text-xl font-semibold tabular-nums">{{ fmt(a.existencias) }} {{ a.unidad }}</span>
        </div>
        <p v-if="bajo(a)" class="text-amber-600 font-medium">Por debajo del mínimo ({{ fmt(a.minimo) }} {{ a.unidad }})</p>
        <div class="flex gap-2">
          <UInput v-model="cantidades[a.id]" class="w-28" size="lg" inputmode="decimal" placeholder="Cantidad" />
          <UButton size="lg" variant="outline" @click="mover(a, 'entrada')">+ Entrada</UButton>
          <UButton size="lg" variant="outline" @click="mover(a, 'salida')">− Merma</UButton>
          <UButton size="lg" variant="outline" @click="mover(a, 'ajuste')">Fijar</UButton>
        </div>
        <div class="flex items-center gap-2">
          <span class="opacity-70">Mínimo</span>
          <UInput :model-value="String(a.minimo)" class="w-24" size="md" inputmode="decimal" @change="(e: Event) => ajustes(a, { minimo: num((e.target as HTMLInputElement).value) || 0 })" />
          <UButton class="ml-auto" size="md" variant="ghost" color="error" @click="borrar(a)">Borrar</UButton>
        </div>
      </li>
      <li v-if="!articulos.length" class="opacity-70 text-center">Aún no hay artículos.</li>
    </ul>

    <section v-if="movs.length" class="flex flex-col gap-1">
      <h2 class="text-lg font-semibold">Últimos movimientos</h2>
      <div v-for="m in movs" :key="m.id" class="flex justify-between gap-2 text-sm">
        <span>{{ fechaCorta(m.creado_en) }} {{ horaCorta(m.creado_en) }} · {{ m.articulo?.nombre }} <em class="opacity-70">{{ m.motivo }}</em></span>
        <span class="tabular-nums" :class="Number(m.cantidad) < 0 ? 'text-red-600' : 'text-green-700'">{{ Number(m.cantidad) > 0 ? '+' : '' }}{{ fmt(Number(m.cantidad)) }} {{ m.articulo?.unidad }}</span>
      </div>
    </section>
  </div>
</template>
