<script setup lang="ts">
import { faseTiempo } from '~~/shared/tiempos'
import type { ItemMapa, SeparadorMapa } from '~/components/sala/SalaMapa.vue'

definePageMeta({ layout: 'sala', middleware: 'rol', roles: ['camarero', 'encargado', 'administrador'] })
interface MesaFila {
  id: string, numero: string, tipo: string, zona_id: string | null
  cuenta_mesa: { abierta: boolean, cuenta_id: string }[]
}
interface ListaFila {
  id: string, nombre: string, cantidad: number, area_id: string | null, autor_id: string | null
  estado: 'pendiente' | 'en_preparacion' | 'lista', creada_en: string, liberada_en: string | null
  producto: { tiempo_prep_min: number | null } | null
  area: { nombre: string, cronometro: boolean, umbral_min: number | null } | null
  comanda: { cuenta_id: string, cuenta: { cuenta_mesa: { mesa: { numero: string } | null }[] } | null } | null
}

const { $supabase } = useNuxtApp()
const sesion = useSesionStore()
const mesas = ref<MesaFila[]>([])
const zonas = ref<{ id: string, nombre: string }[]>([])
const todasLineas = ref<ListaFila[]>([])
const listas = computed(() => todasLineas.value.filter(l => l.estado === 'lista'))
const ahora = useAhora()
const error = ref('')
const niveles = ref<Record<string, string>>({})
interface PM { mesa_id: string, x: number, y: number, ancho: number, alto: number, forma: 'cuadrada' | 'redonda' | 'rectangular', angulo: number }
const plano = ref<PM[]>([])
const separadores = ref<SeparadorMapa[]>([])
const vista = ref<'lista' | 'mapa'>('mapa')
const juntando = ref(false)
const elegidas = ref<string[]>([])

const cargar = async () => {
  const [m, z, l, p] = await Promise.all([
    $supabase.from('mesa').select('id, numero, tipo, zona_id, cuenta_mesa(abierta, cuenta_id)').order('numero'),
    $supabase.from('zona').select('id, nombre').order('orden'),
    $supabase.from('linea').select('id, nombre, cantidad, area_id, autor_id, estado, creada_en, liberada_en, producto(tiempo_prep_min), area(nombre, cronometro, umbral_min), comanda(cuenta_id, cuenta(cuenta_mesa(mesa(numero))))').in('estado', ['pendiente', 'en_preparacion', 'lista']),
    $supabase.from('perfil_salon').select('perfil_mesa(mesa_id, x, y, ancho, alto, forma, angulo), perfil_separador(id, x, y, largo, angulo)').eq('activo', true).maybeSingle()
  ])
  plano.value = ((p.data?.perfil_mesa ?? []) as PM[]).map(x => ({ ...x, x: Number(x.x), y: Number(x.y), ancho: Number(x.ancho), alto: Number(x.alto), angulo: Number(x.angulo ?? 0) }))
  separadores.value = ((p.data?.perfil_separador ?? []) as SeparadorMapa[]).map(x => ({ ...x, x: Number(x.x), y: Number(x.y), largo: Number(x.largo), angulo: Number(x.angulo ?? 0) }))
  mesas.value = (m.data ?? []) as unknown as MesaFila[]
  zonas.value = z.data ?? []
  todasLineas.value = (l.data ?? []) as unknown as ListaFila[]
  const cuentas = [...new Set(listas.value.map(x => x.comanda?.cuenta_id).filter((x): x is string => !!x))]
  if (cuentas.length) {
    const { data: n } = await $supabase.rpc('mis_niveles_cuentas', { p_cuentas: cuentas })
    niveles.value = Object.fromEntries(((n ?? []) as { cuenta_id: string, nivel: string }[]).map(x => [x.cuenta_id, x.nivel]))
  }
}
// Aviso con vibración larga cuando algo propio pasa a «listo» (solo con la app abierta)
let listasPrevias: Set<string> | null = null
const avisarNuevas = () => {
  const ahoraIds = new Set(avisos.value.flatMap(a => a.ids))
  if (listasPrevias && [...ahoraIds].some(id => !listasPrevias!.has(id))) vibrar([400, 150, 400, 150, 400])
  listasPrevias = ahoraIds
}
onMounted(async () => {
  vista.value = (localStorage.getItem('kx-vista') as typeof vista.value) ?? 'mapa'
  await cargar()
})
watch(vista, v => localStorage.setItem('kx-vista', v))
const { estado } = useTiempoReal(cargar)

const cuentaDe = (id: string) => mesas.value.find(m => m.id === id)?.cuenta_mesa.find(c => c.abierta)?.cuenta_id ?? null
const marcas = computed(() => marcasDeGrupos(mesas.value.map(m => ({ numero: m.numero, cuentaId: cuentaDe(m.id) }))))
const marcaDe = (id: string) => { const c = cuentaDe(id); return c ? marcas.value.get(c) ?? null : null }
const items = computed<ItemMapa[]>(() => plano.value.flatMap((p) => {
  const m = mesas.value.find(x => x.id === p.mesa_id)
  if (!m) return [] // no la ves (modo asignado) o no existe
  const cuenta = cuentaDe(m.id)
  return [{
    mesaId: m.id, numero: m.numero, x: p.x, y: p.y, ancho: p.ancho, alto: p.alto, forma: p.forma, angulo: p.angulo,
    ocupada: !!cuenta, avisos: avisosDe(m), puntos: puntosDe(m.id), grupo: marcaDe(m.id), seleccionada: elegidas.value.includes(m.id)
  }]
}))

const tocarMesa = async (id: string) => {
  if (!juntando.value) return navigateTo(`/sala/mesa/${id}`)
  elegidas.value = elegidas.value.includes(id) ? elegidas.value.filter(x => x !== id) : [...elegidas.value, id]
}
const cancelarJuntar = () => { juntando.value = false; elegidas.value = [] }
const confirmarJuntar = async () => {
  error.value = ''
  const ocupadas = elegidas.value.filter(id => cuentaDe(id))
  if (elegidas.value.length < 2) { error.value = 'Elige al menos dos mesas'; return }
  if (ocupadas.length > 1) { error.value = 'Solo puedes juntar una cuenta con mesas libres'; return }
  const libres = elegidas.value.filter(id => !cuentaDe(id))
  if (!ocupadas.length) {
    // Todas libres: la cuenta nace con varias mesas al enviar la primera comanda
    const [primera, ...resto] = libres
    cancelarJuntar()
    return navigateTo(`/sala/mesa/${primera}?con=${resto.join(',')}`)
  }
  const cuentaId = cuentaDe(ocupadas[0]!)
  try {
    for (const mesaId of libres) await sesion.api('/api/cuentas/mesas', { cuentaId, accion: 'juntar', mesaId })
    cancelarJuntar()
  } catch (e) { error.value = (e as { statusMessage?: string }).statusMessage ?? 'No se pudo juntar' }
  await cargar()
}

// Puntos por mesa: amarillo en preparación, verde listo para servir, rojo si pasa el tiempo del área
interface Puntos { amarillo: number, verde: number, rojo: number }
const puntosPorCuenta = computed(() => {
  const m = new Map<string, Puntos>()
  for (const l of todasLineas.value) {
    const c = l.comanda?.cuenta_id
    if (!c) continue
    const p = m.get(c) ?? { amarillo: 0, verde: 0, rojo: 0 }
    if (l.estado === 'lista') p.verde += l.cantidad
    else {
      const tarde = !!l.area?.cronometro && faseTiempo(minutosDesde(l.liberada_en ?? l.creada_en, ahora.value), l.producto?.tiempo_prep_min ?? l.area.umbral_min) === 'rojo'
      if (tarde) p.rojo += l.cantidad
      else p.amarillo += l.cantidad
    }
    m.set(c, p)
  }
  return m
})
const puntosDe = (id: string): Puntos | null => { const c = cuentaDe(id); return c ? puntosPorCuenta.value.get(c) ?? null : null }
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
  const mapa = new Map<string, { clave: string, cuentaId: string, mesa: string, area: string, ids: string[] }>()
  // Aviso solo de lo que puedes servir: lo propio en «compartido», todo en «abierto» o mesas asignadas
  const mio = (l: ListaFila) => niveles.value[l.comanda?.cuenta_id ?? ''] === 'total' || l.autor_id === sesion.miembro?.id
  for (const l of listas.value.filter(mio)) {
    const mesasTxt = (l.comanda?.cuenta?.cuenta_mesa ?? []).map(c => c.mesa?.numero).filter(Boolean).join('+')
    const clave = `${l.comanda?.cuenta_id}|${l.area_id}`
    const a = mapa.get(clave) ?? { clave, cuentaId: l.comanda?.cuenta_id ?? '', mesa: `${mesasTxt.includes('+') ? 'Mesas' : 'Mesa'} ${mesasTxt}`, area: l.area?.nombre ?? 'Pedido', ids: [] }
    a.ids.push(l.id)
    mapa.set(clave, a)
  }
  return [...mapa.values()]
})
watch(avisos, avisarNuevas)
const { vibrar } = useVibracion()
const servir = async (ids: string[]) => {
  vibrar(40)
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
      <UButton v-for="a in avisos" :key="a.clave" size="xl" color="success" block class="justify-between" @click="servir(a.ids)">
        <span><strong class="font-extrabold">{{ a.mesa }}</strong> · {{ a.area }} listo</span>
        <span class="text-sm font-normal opacity-90 flex items-center gap-1">Marcar servido <UIcon name="i-lucide-check" class="size-5" /></span>
      </UButton>
    </section>

    <div v-if="plano.length" class="grid grid-cols-2 gap-2">
      <UButton size="xl" :variant="vista === 'mapa' ? 'solid' : 'outline'" block @click="vista = 'mapa'">Mapa</UButton>
      <UButton size="xl" :variant="vista === 'lista' ? 'solid' : 'outline'" block @click="vista = 'lista'">Lista</UButton>
    </div>

    <section v-if="plano.length && vista === 'mapa'" class="flex flex-col gap-3">
      <SalaMapa :items="items" :separadores="separadores" @tocar="tocarMesa" />
      <div v-if="!juntando"><UButton size="xl" variant="outline" block @click="juntando = true">Juntar mesas</UButton></div>
      <div v-else class="flex flex-col gap-2">
        <p class="text-center">Toca las mesas que quieres juntar ({{ elegidas.length }} elegidas).</p>
        <div class="grid grid-cols-2 gap-2">
          <UButton size="xl" variant="outline" block @click="cancelarJuntar">Cancelar</UButton>
          <UButton size="xl" block :disabled="elegidas.length < 2" @click="confirmarJuntar">Juntar</UButton>
        </div>
      </div>
    </section>

    <section v-for="g in (vista === 'lista' || !plano.length) ? grupos : []" :key="g.id" class="flex flex-col gap-2">
      <h2 class="font-semibold">{{ g.nombre }}</h2>
      <div class="grid grid-cols-3 sm:grid-cols-4 gap-2">
        <NuxtLink
          v-for="m in g.mesas" :key="m.id" :to="`/sala/mesa/${m.id}`"
          class="relative min-h-20 rounded-xl border-2 flex items-center justify-center text-xl font-semibold transition-transform active:scale-95 active:ring-4 active:ring-sky-400 focus-visible:ring-4 focus-visible:ring-sky-400"
          :class="[ocupada(m) ? 'bg-navy-700 text-white border-navy-700' : 'border-navy-200', marcaDe(m.id) ? `ring-4 ${marcaDe(m.id)!.anillo}` : '']"
        >
          {{ m.numero }}
          <span v-if="marcaDe(m.id)" class="absolute -bottom-2 -left-2 size-7 rounded-full text-white text-sm font-bold flex items-center justify-center" :class="marcaDe(m.id)!.fondo" :aria-label="`Grupo ${marcaDe(m.id)!.letra}`">{{ marcaDe(m.id)!.letra }}</span>
          <SalaPuntos v-if="puntosDe(m.id)" :puntos="puntosDe(m.id)!" class="absolute -top-2 -right-2" />
        </NuxtLink>
      </div>
    </section>
    <p class="flex flex-wrap gap-x-4 gap-y-1 text-sm opacity-80" aria-label="Leyenda">
      <span class="inline-flex items-center gap-1"><i class="size-3 rounded-full bg-amber-400" />En preparación</span>
      <span class="inline-flex items-center gap-1"><i class="size-3 rounded-full bg-green-600" />Listo para servir</span>
      <span class="inline-flex items-center gap-1"><i class="size-3 rounded-full bg-red-600" />Tarda demasiado</span>
    </p>
    <p v-if="!grupos.length && !plano.length" class="opacity-70 text-center">Aún no hay mesas. El administrador las crea en Administración → Mesas.</p>
  </div>
</template>
