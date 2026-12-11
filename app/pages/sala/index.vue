<script setup lang="ts">
definePageMeta({ layout: 'sala', middleware: 'rol', roles: ['camarero', 'encargado', 'administrador'] })
interface MesaFila {
  id: string, numero: string, tipo: string, zona_id: string | null
  cuenta_mesa: { abierta: boolean, cuenta_id: string }[]
}
interface ListaFila {
  id: string, nombre: string, cantidad: number, area_id: string | null, autor_id: string | null
  area: { nombre: string } | null
  comanda: { cuenta_id: string, cuenta: { cuenta_mesa: { mesa: { numero: string } | null }[] } | null } | null
}

const { $supabase } = useNuxtApp()
const sesion = useSesionStore()
const mesas = ref<MesaFila[]>([])
const zonas = ref<{ id: string, nombre: string }[]>([])
const listas = ref<ListaFila[]>([])
const error = ref('')
const niveles = ref<Record<string, string>>({})

const cargar = async () => {
  const [m, z, l] = await Promise.all([
    $supabase.from('mesa').select('id, numero, tipo, zona_id, cuenta_mesa(abierta, cuenta_id)').order('numero'),
    $supabase.from('zona').select('id, nombre').order('orden'),
    $supabase.from('linea').select('id, nombre, cantidad, area_id, autor_id, area(nombre), comanda(cuenta_id, cuenta(cuenta_mesa(mesa(numero))))').eq('estado', 'lista')
  ])
  mesas.value = (m.data ?? []) as unknown as MesaFila[]
  zonas.value = z.data ?? []
  listas.value = (l.data ?? []) as unknown as ListaFila[]
  const cuentas = [...new Set(listas.value.map(x => x.comanda?.cuenta_id).filter((x): x is string => !!x))]
  if (cuentas.length) {
    const { data: n } = await $supabase.rpc('mis_niveles_cuentas', { p_cuentas: cuentas })
    niveles.value = Object.fromEntries(((n ?? []) as { cuenta_id: string, nivel: string }[]).map(x => [x.cuenta_id, x.nivel]))
  }
}
onMounted(cargar)
const { estado } = useTiempoReal(cargar)

const ocupada = (m: MesaFila) => m.cuenta_mesa.some(c => c.abierta)
const avisosDe = (m: MesaFila) => {
  const cuentaId = m.cuenta_mesa.find(c => c.abierta)?.cuenta_id
  return cuentaId ? avisos.value.filter(a => a.cuentaId === cuentaId).reduce((n, a) => n + a.ids.length, 0) : 0
}
const grupos = computed(() => {
  const g = zonas.value.map(z => ({ id: z.id, nombre: z.nombre, mesas: mesas.value.filter(m => m.zona_id === z.id && m.tipo === 'mesa') }))
  const barra = mesas.value.filter(m => m.tipo === 'barra')
  const sueltas = mesas.value.filter(m => m.tipo === 'mesa' && !zonas.value.some(z => z.id === m.zona_id))
  return [...g, ...(barra.length ? [{ id: 'barra', nombre: 'Barra', mesas: barra }] : []), ...(sueltas.length ? [{ id: 'sin', nombre: 'Mesas', mesas: sueltas }] : [])].filter(x => x.mesas.length)
})

// Avisos: «Mesa 5: bebidas listas». Un toque los marca como servidos.
const avisos = computed(() => {
  const mapa = new Map<string, { clave: string, cuentaId: string, texto: string, ids: string[] }>()
  // Aviso solo de lo que puedes servir: lo propio en «compartido», todo en «abierto» o mesas asignadas
  const mio = (l: ListaFila) => niveles.value[l.comanda?.cuenta_id ?? ''] === 'total' || l.autor_id === sesion.miembro?.id
  for (const l of listas.value.filter(mio)) {
    const mesasTxt = (l.comanda?.cuenta?.cuenta_mesa ?? []).map(c => c.mesa?.numero).filter(Boolean).join('+')
    const clave = `${l.comanda?.cuenta_id}|${l.area_id}`
    const a = mapa.get(clave) ?? { clave, cuentaId: l.comanda?.cuenta_id ?? '', texto: `Mesa ${mesasTxt}: ${l.area?.nombre ?? 'pedido'} listo`, ids: [] }
    a.ids.push(l.id)
    mapa.set(clave, a)
  }
  return [...mapa.values()]
})
const servir = async (ids: string[]) => {
  error.value = ''
  try {
    await Promise.all(ids.map(lineaId => sesion.api('/api/lineas/estado', { lineaId, estado: 'servida' })))
  } catch (e) { error.value = (e as { statusMessage?: string }).statusMessage ?? 'No se pudo marcar' }
  await cargar()
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <p v-if="estado === 'caido'" class="rounded-lg bg-amber-100 text-amber-900 p-2 text-center" role="status">Sin conexión. Reconectando…</p>
    <p v-if="error" class="text-red-600" role="alert">{{ error }}</p>

    <section v-if="avisos.length" class="flex flex-col gap-2">
      <h2 class="font-semibold">Para servir</h2>
      <UButton v-for="a in avisos" :key="a.clave" size="xl" color="success" block @click="servir(a.ids)">{{ a.texto }} · tocar al servir</UButton>
    </section>

    <section v-for="g in grupos" :key="g.id" class="flex flex-col gap-2">
      <h2 class="font-semibold">{{ g.nombre }}</h2>
      <div class="grid grid-cols-3 sm:grid-cols-4 gap-2">
        <NuxtLink
          v-for="m in g.mesas" :key="m.id" :to="`/sala/mesa/${m.id}`"
          class="relative min-h-20 rounded-xl border-2 flex items-center justify-center text-xl font-semibold"
          :class="ocupada(m) ? 'bg-blue-600 text-white border-blue-600' : 'border-default'"
        >
          {{ m.numero }}
          <span v-if="avisosDe(m)" class="absolute -top-2 -right-2 size-7 rounded-full bg-green-600 text-white text-sm flex items-center justify-center">{{ avisosDe(m) }}</span>
        </NuxtLink>
      </div>
    </section>
    <p v-if="!grupos.length" class="opacity-70 text-center">Aún no hay mesas. El administrador las crea en Administración → Mesas.</p>
  </div>
</template>
