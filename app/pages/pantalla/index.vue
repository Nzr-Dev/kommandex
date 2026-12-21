<script setup lang="ts">
definePageMeta({ layout: 'pantalla', middleware: 'rol', roles: ['preparacion', 'encargado', 'administrador'] })

interface Area { id: string, nombre: string, cronometro: boolean, umbral_min: number | null, sonido: boolean }
interface Fila {
  id: string, nombre: string, cantidad: number, nota: string | null, pase: number
  estado: 'retenida' | 'pendiente' | 'en_preparacion' | 'lista' | 'servida'
  urgente: boolean, alergia: boolean, alergia_texto: string | null, tardia: boolean
  creada_en: string, liberada_en: string | null, lista_en: string | null, comanda_id: string
  comanda: { numero: number, autor_nombre: string | null, cuenta: { etiqueta: string | null, cuenta_mesa: { mesa: { numero: string } | null }[] } | null } | null
}
interface Tarjeta { id: string, lineas: Fila[], activas: Fila[] }

const { $supabase } = useNuxtApp()
const sesion = useSesionStore()
const ahora = useAhora()
const areas = ref<Area[]>([])
const areaId = ref('')
const pendientes = ref<Fila[]>([])
const historial = ref<Fila[]>([])
const error = ref('')
const sonidoActivo = useState('prep-sonido', () => false)
const verMas = ref(false)
let ctx: AudioContext | null = null
let conocidas = new Set<string>()
let primeraCarga = true

const area = computed(() => areas.value.find(a => a.id === areaId.value) ?? null)

const cargarAreas = async () => {
  let ids: string[] | null = null
  if (sesion.miembro?.rol === 'preparacion') {
    const { data } = await $supabase.from('miembro_area').select('area_id')
    ids = (data ?? []).map(x => x.area_id)
  }
  const { data } = await $supabase.from('area').select('id, nombre, cronometro, umbral_min, sonido').order('orden')
  areas.value = ((data ?? []) as Area[]).filter(a => !ids || ids.includes(a.id))
  const guardada = localStorage.getItem('kx-area')
  areaId.value = areas.value.find(a => a.id === guardada)?.id ?? areas.value[0]?.id ?? ''
}

const pitido = () => {
  if (!ctx || !sonidoActivo.value || area.value?.sonido === false) return
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.frequency.value = 880
  g.gain.value = 0.2
  o.connect(g).connect(ctx.destination)
  o.start()
  o.stop(ctx.currentTime + 0.35)
}
const activarSonido = () => {
  ctx ??= new AudioContext()
  void ctx.resume()
  sonidoActivo.value = true
  pitido()
}

const CAMPOS = 'id, nombre, cantidad, nota, pase, estado, urgente, alergia, alergia_texto, tardia, creada_en, liberada_en, lista_en, comanda_id, comanda(numero, autor_nombre, cuenta(etiqueta, cuenta_mesa(mesa(numero))))'
const cargar = async () => {
  if (!areaId.value) return
  const [p, h] = await Promise.all([
    $supabase.from('linea').select(CAMPOS).eq('area_id', areaId.value).in('estado', ['retenida', 'pendiente', 'en_preparacion']).order('creada_en'),
    $supabase.from('linea').select(CAMPOS).eq('area_id', areaId.value).in('estado', ['lista', 'servida']).order('lista_en', { ascending: false }).limit(80)
  ])
  if (p.error) { error.value = p.error.message; return }
  pendientes.value = (p.data ?? []) as unknown as Fila[]
  historial.value = (h.data ?? []) as unknown as Fila[]
  const nuevas = pendientes.value.filter(f => f.estado === 'pendiente' && !conocidas.has(f.id))
  if (nuevas.length && !primeraCarga) pitido()
  conocidas = new Set(pendientes.value.filter(f => f.estado !== 'retenida').map(f => f.id))
  primeraCarga = false
}

watch(areaId, (v) => { if (v) { localStorage.setItem('kx-area', v); primeraCarga = true; void cargar() } })
const { estado } = useTiempoReal(cargar)

// Pantalla siempre encendida
let bloqueo: WakeLockSentinel | null = null
const pedirBloqueo = async () => {
  try { bloqueo = (await navigator.wakeLock?.request('screen')) ?? null } catch { /* sin soporte o denegado */ }
}
const alVolver = () => { if (document.visibilityState === 'visible') void pedirBloqueo() }
onMounted(async () => {
  window.addEventListener('kx-activar-sonido', activarSonido)
  await cargarAreas()
  void pedirBloqueo()
  document.addEventListener('visibilitychange', alVolver)
})
onBeforeUnmount(() => {
  window.removeEventListener('kx-activar-sonido', activarSonido)
  document.removeEventListener('visibilitychange', alVolver)
  void bloqueo?.release()
})

// Una tarjeta es un pedido (comanda) con las líneas de esta área
const base = (f: Fila) => f.liberada_en ?? f.creada_en
const tarjetas = computed(() => {
  const m = new Map<string, Tarjeta>()
  for (const f of [...pendientes.value, ...historial.value]) {
    const t = m.get(f.comanda_id) ?? { id: f.comanda_id, lineas: [], activas: [] }
    t.lineas.push(f)
    if (f.estado === 'pendiente' || f.estado === 'en_preparacion') t.activas.push(f)
    m.set(f.comanda_id, t)
  }
  for (const t of m.values()) t.lineas.sort((a, b) => a.creada_en.localeCompare(b.creada_en) || a.nombre.localeCompare(b.nombre))
  return [...m.values()]
})
const urgente = (t: Tarjeta) => t.activas.some(f => f.urgente)
// Comanda que llegó tarde (se tomó sin conexión): hay que confirmar si ya se hizo antes de prepararla
const lineasTardias = (t: Tarjeta) => t.activas.filter(f => f.tardia)
const tardiaT = (t: Tarjeta) => lineasTardias(t).length > 0
const haceTomada = (t: Tarjeta) => minutosDesde(lineasTardias(t).map(f => f.creada_en).sort()[0] ?? '', ahora.value)
const resolverTardia = (t: Tarjeta, que: 'ya_hecho' | 'preparar') =>
  accion(() => sesion.api('/api/lineas/tardia', { lineaIds: lineasTardias(t).map(f => f.id), accion: que }))
const desde = (t: Tarjeta) => t.activas.map(base).sort()[0] ?? ''
// Por hacer: urgentes primero y después por hora de llegada (el más antiguo arriba)
const porHacer = computed(() => tarjetas.value.filter(t => t.activas.length)
  .sort((a, b) => Number(urgente(b)) - Number(urgente(a)) || desde(a).localeCompare(desde(b))))
const enEspera = computed(() => tarjetas.value.filter(t => !t.activas.length && t.lineas.some(f => f.estado === 'retenida')))
// Hechos: el más reciente arriba
const ultimaLista = (t: Tarjeta) => t.lineas.map(f => f.lista_en ?? '').sort().reverse()[0] ?? ''
const hechos = computed(() => tarjetas.value.filter(t => !t.activas.length && !t.lineas.some(f => f.estado === 'retenida'))
  .sort((a, b) => ultimaLista(b).localeCompare(ultimaLista(a))))
const hechosVisibles = computed(() => (verMas.value ? hechos.value : hechos.value.slice(0, 8)))

const mesaDe = (t: Tarjeta) => {
  const c = t.lineas[0]?.comanda?.cuenta
  const n = (c?.cuenta_mesa ?? []).map(x => x.mesa?.numero).filter(Boolean)
  return { texto: `${n.length > 1 ? 'Mesas' : 'Mesa'} ${n.join(' + ') || '?'}`, etiqueta: c?.etiqueta ?? null }
}
const minutos = (t: Tarjeta) => minutosDesde(desde(t), ahora.value)
const tarde = (t: Tarjeta) => !!area.value?.cronometro && !!area.value.umbral_min && minutos(t) >= area.value.umbral_min
const duracion = (t: Tarjeta) => {
  const fin = ultimaLista(t)
  const ini = t.lineas.map(base).sort()[0]
  return fin && ini ? Math.max(0, Math.round((new Date(fin).getTime() - new Date(ini).getTime()) / 60000)) : 0
}

const accion = async (peticion: () => Promise<unknown>) => {
  error.value = ''
  try { await peticion() } catch (e) { error.value = (e as { statusMessage?: string }).statusMessage ?? 'No se pudo cambiar' }
  await cargar()
}
const cambiar = (ids: string[], estadoNuevo: string) =>
  accion(() => Promise.all(ids.map(lineaId => sesion.api('/api/lineas/estado', { lineaId, estado: estadoNuevo }))))
const todoListo = (t: Tarjeta) => cambiar(t.activas.map(f => f.id), 'lista')
const restaurar = (t: Tarjeta) => cambiar(t.lineas.filter(f => ['lista', 'servida'].includes(f.estado)).map(f => f.id), 'pendiente')
const alternarUrgente = (t: Tarjeta) =>
  accion(() => sesion.api('/api/lineas/urgente', { lineaIds: t.activas.map(f => f.id), urgente: !urgente(t) }))
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="flex flex-wrap items-center gap-2">
      <UButton
        v-for="a in areas" :key="a.id" size="xl" :variant="a.id === areaId ? 'solid' : 'outline'" color="neutral"
        @click="areaId = a.id"
      >{{ a.nombre }}</UButton>
      <span v-if="estado === 'caido'" class="ml-auto rounded-lg bg-amber-500 text-black px-3 py-2 font-semibold" role="status">Sin conexión</span>
    </div>
    <p v-if="error" class="text-error" role="alert">{{ error }}</p>
    <p v-if="!areas.length" class="opacity-70 text-center text-xl">No tienes ninguna área asignada. Pídeselo al administrador.</p>

    <!-- Por hacer: una tarjeta alargada por pedido, el más antiguo (o urgente) arriba -->
    <section class="flex flex-col gap-3" aria-label="Pedidos por hacer">
      <article
        v-for="t in porHacer" :key="t.id"
        class="rounded-xl border-2 p-3 grid gap-3 md:grid-cols-[6.5rem_9rem_1fr_auto] items-start"
        :class="[urgente(t) ? 'border-red-600 bg-red-50 dark:bg-red-950/40' : tardiaT(t) ? 'border-violet-600 bg-violet-50 dark:bg-violet-950/40' : tarde(t) ? 'border-red-500' : 'border-default', t.activas.some(f => f.alergia) ? 'border-l-[10px] border-l-red-600' : '']"
      >
        <div class="rounded-lg border border-default px-2 py-1 text-center">
          <div class="text-2xl font-bold leading-none">#{{ t.lineas[0]?.comanda?.numero }}</div>
          <div class="text-xs opacity-70 truncate">{{ t.lineas[0]?.comanda?.autor_nombre ?? '—' }}</div>
        </div>
        <div>
          <h2 class="text-2xl font-bold leading-tight">{{ mesaDe(t).texto }}</h2>
          <p v-if="mesaDe(t).etiqueta" class="text-sm opacity-70">{{ mesaDe(t).etiqueta }}</p>
          <span v-if="urgente(t)" class="mt-1 inline-flex items-center gap-1 rounded-md bg-red-600 text-white text-sm font-bold px-2 py-0.5">
            <UIcon name="i-lucide-flame" class="size-4" /> URGENTE
          </span>
          <span v-if="tardiaT(t)" class="mt-1 flex items-center gap-1 rounded-md bg-violet-700 text-white text-sm font-bold px-2 py-0.5">
            <UIcon name="i-lucide-clock-alert" class="size-4 shrink-0" /> TARDÍA: tomada hace {{ haceTomada(t) }} min
          </span>
        </div>
        <ul class="flex flex-col gap-2">
          <li
            v-for="f in t.lineas" :key="f.id"
            class="flex items-start gap-3 rounded-lg px-2 py-1"
            :class="f.estado === 'lista' || f.estado === 'servida' ? 'opacity-50' : f.estado === 'retenida' ? 'opacity-60 border border-dashed border-default' : 'bg-elevated'"
          >
            <span class="text-3xl font-extrabold min-w-10 text-right tabular-nums">{{ f.cantidad }}</span>
            <div class="flex-1">
              <p class="text-xl font-bold leading-tight" :class="f.estado === 'lista' || f.estado === 'servida' ? 'line-through' : ''">
                {{ f.nombre }}<span v-if="f.estado === 'retenida'" class="text-sm font-normal"> · pase {{ f.pase }}, en espera</span>
              </p>
              <div class="flex flex-wrap items-center gap-2 mt-1">
                <span
                  v-if="f.alergia"
                  class="inline-flex items-center gap-2 rounded-md border-2 border-red-600 bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300 font-extrabold px-2 py-1 uppercase"
                >
                  <UIcon name="i-lucide-triangle-alert" class="size-6 text-amber-500" />
                  Alergia<template v-if="f.alergia_texto">: {{ f.alergia_texto }}</template>
                </span>
                <span v-if="f.nota" class="text-lg font-medium text-amber-800 dark:text-amber-300">{{ f.nota }}</span>
              </div>
            </div>
            <UButton
              v-if="(f.estado === 'pendiente' || f.estado === 'en_preparacion') && !f.tardia" size="xl" variant="outline" color="neutral"
              icon="i-lucide-check" :aria-label="`Marcar listo: ${f.nombre}`" @click="cambiar([f.id], 'lista')"
            />
            <UIcon v-else-if="f.estado === 'lista' || f.estado === 'servida'" name="i-lucide-check" class="size-8 mt-1" />
          </li>
        </ul>
        <div class="flex md:flex-col items-center md:items-end justify-between gap-2 md:min-w-40">
          <p v-if="area?.cronometro" class="text-3xl font-bold tabular-nums" :class="tarde(t) ? 'text-error' : ''">{{ minutos(t) }} min</p>
          <template v-if="tardiaT(t)">
            <p class="text-sm font-semibold text-violet-800 dark:text-violet-300 md:text-right">¿Ya se hizo esta comanda?</p>
            <UButton size="xl" block color="neutral" variant="outline" icon="i-lucide-check" @click="resolverTardia(t, 'ya_hecho')">Ya se hizo antes</UButton>
            <UButton size="xl" block icon="i-lucide-chef-hat" @click="resolverTardia(t, 'preparar')">Preparar</UButton>
          </template>
          <UButton v-else size="xl" block icon="i-lucide-check-check" @click="todoListo(t)">Todo listo</UButton>
          <UButton size="md" variant="ghost" :color="urgente(t) ? 'neutral' : 'error'" icon="i-lucide-flame" @click="alternarUrgente(t)">
            {{ urgente(t) ? 'Quitar urgente' : 'Urgente' }}
          </UButton>
        </div>
      </article>
      <p v-if="areas.length && !porHacer.length" class="opacity-70 text-center text-xl py-10">Todo al día.</p>
    </section>

    <section v-if="enEspera.length" class="flex flex-col gap-2" aria-label="Pedidos en espera">
      <h2 class="text-lg font-semibold opacity-80">En espera del «marchar»</h2>
      <ul class="flex flex-col gap-2">
        <li v-for="t in enEspera" :key="t.id" class="rounded-lg border border-dashed border-default px-3 py-2 opacity-70 flex flex-wrap gap-x-4">
          <strong>{{ mesaDe(t).texto }}</strong>
          <span v-for="f in t.lineas.filter(x => x.estado === 'retenida')" :key="f.id">pase {{ f.pase }} · {{ f.cantidad }}× {{ f.nombre }}</span>
        </li>
      </ul>
    </section>

    <!-- Historial siempre visible: lo último que se hizo arriba, en gris -->
    <section v-if="hechos.length" class="flex flex-col gap-2" aria-label="Pedidos hechos">
      <h2 class="text-lg font-semibold opacity-80">Hechos</h2>
      <article
        v-for="t in hechosVisibles" :key="t.id"
        class="rounded-xl border border-default bg-elevated/60 p-3 grid gap-3 md:grid-cols-[6.5rem_9rem_1fr_auto] items-center opacity-70"
      >
        <div class="rounded-lg border border-default px-2 py-1 text-center">
          <div class="text-xl font-bold leading-none">#{{ t.lineas[0]?.comanda?.numero }}</div>
          <div class="text-xs opacity-70 truncate">{{ t.lineas[0]?.comanda?.autor_nombre ?? '—' }}</div>
        </div>
        <h3 class="text-xl font-semibold">{{ mesaDe(t).texto }}</h3>
        <ul class="flex flex-col gap-1">
          <li v-for="f in t.lineas" :key="f.id" class="flex flex-wrap items-center gap-2">
            <span class="font-bold tabular-nums">{{ f.cantidad }}</span>
            <span class="font-semibold">{{ f.nombre }}</span>
            <span v-if="f.alergia" class="inline-flex items-center gap-1 text-red-700 dark:text-red-300 text-sm font-bold">
              <UIcon name="i-lucide-triangle-alert" class="size-4 text-amber-500" />Alergia<template v-if="f.alergia_texto">: {{ f.alergia_texto }}</template>
            </span>
            <span v-if="f.nota" class="text-sm">{{ f.nota }}</span>
          </li>
        </ul>
        <div class="flex md:flex-col items-center md:items-end gap-2 md:min-w-40">
          <span v-if="area?.cronometro" class="text-sm">Hecho en {{ duracion(t) }} min</span>
          <UButton size="lg" variant="outline" color="neutral" icon="i-lucide-undo-2" @click="restaurar(t)">Restaurar</UButton>
        </div>
      </article>
      <UButton v-if="hechos.length > 8" variant="ghost" color="neutral" size="lg" @click="verMas = !verMas">
        {{ verMas ? 'Ver menos' : `Ver más (${hechos.length - 8})` }}
      </UButton>
    </section>
  </div>
</template>
