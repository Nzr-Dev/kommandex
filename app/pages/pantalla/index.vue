<script setup lang="ts">
import { faseTiempo, type FaseTiempo } from '~~/shared/tiempos'

definePageMeta({ layout: 'pantalla', middleware: 'rol', roles: ['preparacion', 'encargado', 'administrador'] })

interface Area { id: string, nombre: string, cronometro: boolean, umbral_min: number | null, sonido: boolean }
interface Fila {
  id: string, nombre: string, opciones: string | null, producto: { tiempo_prep_min: number | null } | null, cantidad: number, nota: string | null, pase: number
  estado: 'retenida' | 'pendiente' | 'en_preparacion' | 'lista' | 'servida'
  urgente: boolean, alergia: boolean, alergia_texto: string | null, tardia: boolean
  creada_en: string, liberada_en: string | null, lista_en: string | null, comanda_id: string
  comanda: { numero: number, cuenta_id: string, enviada_en: string | null, autor_nombre: string | null, cuenta: { etiqueta: string | null, comensales: number | null, cuenta_mesa: { mesa: { numero: string } | null }[] } | null } | null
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
const { pitar } = usePrepAjustes()
const verMas = ref(false)
let conocidas = new Set<string>()
let primeraCarga = true

const area = computed(() => areas.value.find(a => a.id === areaId.value) ?? null)
// El nombre del área se muestra en la cabecera (no se repite en la página)
const areaNombre = useState<string>('kx-area-nombre', () => '')
watch(area, a => { areaNombre.value = a?.nombre ?? '' }, { immediate: true })
onBeforeUnmount(() => { areaNombre.value = '' })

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

const pitido = () => pitar(area.value?.sonido !== false)

const CAMPOS = 'id, nombre, opciones, producto(tiempo_prep_min), cantidad, nota, pase, estado, urgente, alergia, alergia_texto, tardia, creada_en, liberada_en, lista_en, comanda_id, comanda(numero, cuenta_id, enviada_en, autor_nombre, cuenta(etiqueta, comensales, cuenta_mesa(mesa(numero))))'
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
  await cargarAreas()
  void pedirBloqueo()
  document.addEventListener('visibilitychange', alVolver)
})
onBeforeUnmount(() => {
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
// Fase de color según el tiempo de preparación del área (neutro, verde, amarillo, rojo)
// Tiempo de preparación del pedido: el mayor de sus productos o, si ninguno lo tiene, el del área
const tiempoPrep = (t: Tarjeta) => Math.max(0, ...t.activas.map(f => f.producto?.tiempo_prep_min ?? 0)) || area.value?.umbral_min || null
const fase = (t: Tarjeta): FaseTiempo => (area.value?.cronometro ? faseTiempo(minutos(t), tiempoPrep(t)) : 'neutro')
const BORDE: Record<FaseTiempo, string> = {
  neutro: 'border-slate-400 dark:border-slate-500',
  verde: 'border-green-600',
  amarillo: 'border-amber-400',
  rojo: 'border-red-600'
}
const TEXTO: Record<FaseTiempo, string> = { neutro: '', verde: 'text-green-700 dark:text-green-400', amarillo: 'text-amber-600 dark:text-amber-400', rojo: 'text-red-600 dark:text-red-400' }
const claseBorde = (t: Tarjeta) => (urgente(t) ? 'border-red-600' : tardiaT(t) ? 'border-violet-600' : BORDE[fase(t)])
// Nombre del plato sin las opciones elegidas (se muestran aparte, en ámbar)
const nombreBase = (f: Fila) => (f.opciones && f.nombre.endsWith(` (${f.opciones})`) ? f.nombre.slice(0, -(f.opciones.length + 3)) : f.nombre)
const detalle = (f: Fila) => [f.opciones, f.nota].filter(Boolean).join(' · ')
const horaPedido = (t: Tarjeta) => {
  const iso = t.lineas[0]?.comanda?.enviada_en ?? t.lineas[0]?.creada_en
  return iso ? new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : ''
}
const comensalesDe = (t: Tarjeta) => t.lineas[0]?.comanda?.cuenta?.comensales ?? null
const duracion = (t: Tarjeta) => {
  const fin = ultimaLista(t)
  const ini = t.lineas.map(base).sort()[0]
  return fin && ini ? Math.max(0, Math.round((new Date(fin).getTime() - new Date(ini).getTime()) / 60000)) : 0
}

// Vista de solo lectura de todo lo que ha pedido la mesa (también de las comandas ya hechas)
interface ResumenLinea { nombre: string, opciones: string | null, cantidad: number, nota: string | null, pase: number, estado: string, alergia: boolean, alergia_texto: string | null, area: string | null }
interface Resumen { etiqueta: string | null, comensales: number | null, abierta: boolean, mesas: string[], comandas: { numero: number, enviada_en: string, autor: string | null, lineas: ResumenLinea[] }[] }
const verMesa = ref(false)
const resumen = ref<Resumen | null>(null)
const resumenError = ref('')
const abrirMesa = async (t: Tarjeta) => {
  const cuentaId = t.lineas[0]?.comanda?.cuenta_id
  if (!cuentaId) return
  resumen.value = null
  resumenError.value = ''
  verMesa.value = true
  const { data, error: e } = await $supabase.rpc('resumen_cuenta', { p_cuenta: cuentaId })
  if (e) resumenError.value = 'No se pudo cargar la mesa'
  else resumen.value = data as Resumen
}
const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
const ETIQUETA_ESTADO: Record<string, string> = { retenida: 'En espera', pendiente: 'Pendiente', en_preparacion: 'En preparación', lista: 'Lista', servida: 'Servida' }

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
    <div v-if="areas.length > 1 || estado === 'caido'" class="flex flex-wrap items-center gap-2">
      <UButton
        v-for="a in (areas.length > 1 ? areas : [])" :key="a.id" size="xl" :variant="a.id === areaId ? 'solid' : 'outline'" color="neutral"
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
        class="kx-tarjeta rounded-xl border-y border-x-[12px] p-3 grid gap-3 md:grid-cols-[8.5rem_11rem_1fr_auto] items-start shadow-sm"
        :class="[claseBorde(t), urgente(t) ? '!bg-red-100 dark:!bg-red-950/60' : tardiaT(t) ? '!bg-violet-50 dark:!bg-violet-950/40' : '']"
      >
        <div class="flex flex-col gap-2">
          <div class="rounded-lg bg-navy-900 text-white dark:bg-navy-100 dark:text-navy-950 px-2 py-2 text-center">
            <div class="text-3xl font-extrabold leading-none">#{{ t.lineas[0]?.comanda?.numero }}</div>
            <div class="mt-1 text-base font-bold truncate">{{ t.lineas[0]?.comanda?.autor_nombre ?? '—' }}</div>
          </div>
          <span v-if="urgente(t)" class="inline-flex items-center justify-center gap-1 rounded-md bg-red-600 text-white text-lg font-extrabold px-2 py-1">
            <UIcon name="i-lucide-flame" class="size-6" /> URGENTE
          </span>
          <UButton size="lg" block :variant="urgente(t) ? 'outline' : 'soft'" :color="urgente(t) ? 'neutral' : 'error'" icon="i-lucide-flame" @click="alternarUrgente(t)">
            {{ urgente(t) ? 'Quitar urgente' : 'Urgente' }}
          </UButton>
        </div>
        <div>
          <h2 class="text-3xl font-bold leading-tight">{{ mesaDe(t).texto }}</h2>
          <p v-if="mesaDe(t).etiqueta" class="text-base opacity-70">{{ mesaDe(t).etiqueta }}</p>
          <p class="mt-1 text-base opacity-80">Pedido a las <strong>{{ horaPedido(t) }}</strong></p>
          <p v-if="comensalesDe(t)" class="text-base opacity-80">{{ comensalesDe(t) }} comensales</p>
          <UButton class="mt-2" size="md" variant="soft" color="neutral" icon="i-lucide-list" @click="abrirMesa(t)">Ver mesa</UButton>
          <span v-if="tardiaT(t)" class="mt-2 flex items-center gap-1 rounded-md bg-violet-700 text-white text-sm font-bold px-2 py-0.5">
            <UIcon name="i-lucide-clock-alert" class="size-4 shrink-0" /> TARDÍA: tomada hace {{ haceTomada(t) }} min
          </span>
        </div>
        <ul class="flex flex-col gap-2">
          <li
            v-for="f in t.lineas" :key="f.id"
            class="flex items-start gap-3 rounded-lg px-2 py-1"
            :class="f.estado === 'retenida' ? 'opacity-60 border border-dashed border-default' : f.estado === 'lista' || f.estado === 'servida' ? 'bg-green-50 dark:bg-green-950/30' : 'bg-elevated'"
          >
            <span class="text-3xl font-extrabold min-w-10 text-right tabular-nums">{{ f.cantidad }}</span>
            <div class="flex-1">
              <p class="text-xl font-extrabold leading-tight" :class="f.estado === 'lista' || f.estado === 'servida' ? 'opacity-60' : ''">
                {{ nombreBase(f) }}<span v-if="f.estado === 'retenida'" class="text-sm font-normal"> · pase {{ f.pase }}, en espera</span>
              </p>
              <p v-if="detalle(f)" class="mt-0.5 text-lg font-semibold text-amber-700 dark:text-amber-300">{{ detalle(f) }}</p>
              <span
                v-if="f.alergia"
                class="mt-1 inline-flex items-center gap-2 rounded-md border-2 border-red-600 bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300 font-extrabold px-2 py-1 uppercase"
              >
                <UIcon name="i-lucide-triangle-alert" class="size-6 text-amber-500" />
                Alergia<template v-if="f.alergia_texto">: {{ f.alergia_texto }}</template>
              </span>
            </div>
            <UButton
              v-if="(f.estado === 'pendiente' || f.estado === 'en_preparacion') && !f.tardia" size="xl" variant="outline" color="neutral"
              icon="i-lucide-check" :aria-label="`Marcar listo: ${f.nombre}`" @click="cambiar([f.id], 'lista')"
            />
            <UIcon v-else-if="f.estado === 'lista' || f.estado === 'servida'" name="i-lucide-circle-check-big" class="size-9 mt-0.5 text-green-600" aria-label="Hecho" />
          </li>
        </ul>
        <div class="flex md:flex-col items-center md:items-end justify-between gap-2 md:min-w-40">
          <p v-if="area?.cronometro" class="text-4xl font-extrabold tabular-nums" :class="TEXTO[fase(t)]">{{ minutos(t) }} min</p>
          <template v-if="tardiaT(t)">
            <p class="text-sm font-semibold text-violet-800 dark:text-violet-300 md:text-right">¿Ya se hizo esta comanda?</p>
            <UButton size="xl" block color="neutral" variant="outline" icon="i-lucide-check" @click="resolverTardia(t, 'ya_hecho')">Ya se hizo antes</UButton>
            <UButton size="xl" block icon="i-lucide-chef-hat" @click="resolverTardia(t, 'preparar')">Preparar</UButton>
          </template>
          <UButton v-else size="xl" block icon="i-lucide-check-check" @click="todoListo(t)">Todo listo</UButton>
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

    <!-- Historial siempre visible: lo último que se hizo arriba -->
    <section v-if="hechos.length" class="flex flex-col gap-2" aria-label="Pedidos hechos">
      <div class="flex items-center gap-3 pt-2">
        <h2 class="text-xl font-bold">Hechos</h2>
        <div class="h-0.5 flex-1 bg-slate-400/60" role="separator" />
      </div>
      <article
        v-for="t in hechosVisibles" :key="t.id"
        class="kx-tarjeta rounded-xl border-y border-x-[12px] border-green-600/60 p-3 grid gap-3 md:grid-cols-[8.5rem_11rem_1fr_auto] items-center opacity-80"
      >
        <div class="rounded-lg bg-slate-600 text-white px-2 py-1 text-center">
          <div class="text-2xl font-extrabold leading-none">#{{ t.lineas[0]?.comanda?.numero }}</div>
          <div class="text-sm font-bold truncate">{{ t.lineas[0]?.comanda?.autor_nombre ?? '—' }}</div>
        </div>
        <div>
          <h3 class="text-2xl font-bold">{{ mesaDe(t).texto }}</h3>
          <UButton class="mt-1" size="md" variant="soft" color="neutral" icon="i-lucide-list" @click="abrirMesa(t)">Ver mesa</UButton>
        </div>
        <ul class="flex flex-col gap-1">
          <li v-for="f in t.lineas" :key="f.id" class="flex flex-wrap items-center gap-2">
            <UIcon name="i-lucide-circle-check-big" class="size-5 text-green-600" />
            <span class="font-bold tabular-nums">{{ f.cantidad }}</span>
            <span class="font-bold">{{ nombreBase(f) }}</span>
            <span v-if="detalle(f)" class="text-sm font-semibold text-amber-700 dark:text-amber-300">{{ detalle(f) }}</span>
            <span v-if="f.alergia" class="inline-flex items-center gap-1 text-red-700 dark:text-red-300 text-sm font-bold">
              <UIcon name="i-lucide-triangle-alert" class="size-4 text-amber-500" />Alergia<template v-if="f.alergia_texto">: {{ f.alergia_texto }}</template>
            </span>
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

    <!-- Todo lo pedido por la mesa: solo lectura -->
    <UModal v-model:open="verMesa" title="Pedido de la mesa" description="Solo lectura: aquí no se puede cambiar nada.">
      <template #body>
        <p v-if="resumenError" class="text-error" role="alert">{{ resumenError }}</p>
        <p v-else-if="!resumen" class="opacity-70">Cargando…</p>
        <div v-else class="flex flex-col gap-4">
          <p class="text-xl font-bold">
            Mesa {{ resumen.mesas.join(' + ') }}
            <span v-if="resumen.etiqueta" class="font-normal opacity-70"> · {{ resumen.etiqueta }}</span>
            <span v-if="resumen.comensales" class="font-normal opacity-70"> · {{ resumen.comensales }} comensales</span>
          </p>
          <p v-if="!resumen.comandas.length" class="opacity-70">Esta mesa todavía no ha pedido nada.</p>
          <section v-for="c in resumen.comandas" :key="c.numero" class="rounded-lg border border-default p-3 flex flex-col gap-2">
            <h3 class="font-semibold opacity-80">Comanda #{{ c.numero }} · {{ hora(c.enviada_en) }}<template v-if="c.autor"> · {{ c.autor }}</template></h3>
            <ul class="flex flex-col gap-1">
              <li v-for="(l, n) in c.lineas" :key="n" class="flex flex-wrap items-baseline gap-x-2">
                <span class="font-extrabold tabular-nums">{{ l.cantidad }}</span>
                <span class="font-bold">{{ l.opciones && l.nombre.endsWith(` (${l.opciones})`) ? l.nombre.slice(0, -(l.opciones.length + 3)) : l.nombre }}</span>
                <span v-if="l.opciones || l.nota" class="font-semibold text-amber-700 dark:text-amber-300">{{ [l.opciones, l.nota].filter(Boolean).join(' · ') }}</span>
                <span v-if="l.alergia" class="text-red-700 dark:text-red-300 font-bold">Alergia<template v-if="l.alergia_texto">: {{ l.alergia_texto }}</template></span>
                <span class="ml-auto text-sm opacity-70">{{ l.area }} · {{ ETIQUETA_ESTADO[l.estado] ?? l.estado }}</span>
              </li>
            </ul>
          </section>
        </div>
      </template>
    </UModal>
  </div>
</template>
