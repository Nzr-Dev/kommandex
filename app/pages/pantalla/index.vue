<script setup lang="ts">
definePageMeta({ layout: 'pantalla', middleware: 'rol', roles: ['preparacion', 'encargado', 'administrador'] })

interface Area { id: string, nombre: string, cronometro: boolean, umbral_min: number | null, sonido: boolean }
interface Fila {
  id: string, nombre: string, cantidad: number, nota: string | null, pase: number
  estado: 'retenida' | 'pendiente' | 'en_preparacion' | 'lista'
  creada_en: string, liberada_en: string | null, comanda_id: string
  comanda: { numero: number, cuenta: { etiqueta: string | null, cuenta_mesa: { mesa: { numero: string } | null }[] } | null } | null
}

const { $supabase } = useNuxtApp()
const sesion = useSesionStore()
const ahora = useAhora()
const areas = ref<Area[]>([])
const areaId = ref('')
const filas = ref<Fila[]>([])
const error = ref('')
const sonidoActivo = ref(false)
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

const cargar = async () => {
  if (!areaId.value) return
  const { data, error: e } = await $supabase.from('linea')
    .select('id, nombre, cantidad, nota, pase, estado, creada_en, liberada_en, comanda_id, comanda(numero, cuenta(etiqueta, cuenta_mesa(mesa(numero))))')
    .eq('area_id', areaId.value).in('estado', ['retenida', 'pendiente', 'en_preparacion', 'lista']).order('creada_en')
  if (e) { error.value = e.message; return }
  filas.value = (data ?? []) as unknown as Fila[]
  const nuevas = filas.value.filter(f => f.estado === 'pendiente' && !conocidas.has(f.id))
  if (nuevas.length && !primeraCarga) pitido()
  conocidas = new Set(filas.value.filter(f => f.estado !== 'retenida').map(f => f.id))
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
onBeforeUnmount(() => { document.removeEventListener('visibilitychange', alVolver); void bloqueo?.release() })

const base = (f: Fila) => f.liberada_en ?? f.creada_en
const tarjetas = computed(() => {
  const m = new Map<string, Fila[]>()
  for (const f of filas.value.filter(x => x.estado !== 'retenida')) m.set(f.comanda_id, [...(m.get(f.comanda_id) ?? []), f])
  return [...m.values()]
})
const retenidas = computed(() => filas.value.filter(f => f.estado === 'retenida'))
const mesaDe = (f: Fila) => {
  const n = (f.comanda?.cuenta?.cuenta_mesa ?? []).map(c => c.mesa?.numero).filter(Boolean).join('+')
  return `Mesa ${n || '?'}${f.comanda?.cuenta?.etiqueta ? ` · ${f.comanda.cuenta.etiqueta}` : ''}`
}
const minutos = (fs: Fila[]) => {
  const activas = fs.filter(f => f.estado !== 'lista')
  if (!activas.length) return 0
  return minutosDesde(activas.map(base).sort()[0], ahora.value)
}
const color = (fs: Fila[]) => {
  const a = area.value
  if (!a?.cronometro || !a.umbral_min) return 'border-default'
  return minutos(fs) >= a.umbral_min ? 'border-red-500 bg-red-500/10' : 'border-default'
}

const mover = async (f: Fila) => {
  const sig = f.estado === 'pendiente' ? 'en_preparacion' : f.estado === 'en_preparacion' ? 'lista' : null
  if (sig) await cambiar([f.id], sig)
}
const cambiar = async (ids: string[], estadoNuevo: string) => {
  error.value = ''
  try {
    await Promise.all(ids.map(lineaId => sesion.api('/api/lineas/estado', { lineaId, estado: estadoNuevo })))
  } catch (e) { error.value = (e as { statusMessage?: string }).statusMessage ?? 'No se pudo cambiar' }
  await cargar()
}
const siguienteDeTodas = (fs: Fila[]) => fs.some(f => f.estado === 'pendiente') ? 'en_preparacion' : 'lista'
const idsPara = (fs: Fila[]) => fs.filter(f => siguienteDeTodas(fs) === 'en_preparacion' ? f.estado === 'pendiente' : f.estado === 'en_preparacion').map(f => f.id)
const textoEstado = { pendiente: 'Nuevo', en_preparacion: 'En marcha', lista: 'Lista', retenida: 'Retenida' }
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="flex flex-wrap items-center gap-2">
      <UButton
        v-for="a in areas" :key="a.id" size="xl" :variant="a.id === areaId ? 'solid' : 'outline'" color="neutral"
        @click="areaId = a.id"
      >{{ a.nombre }}</UButton>
      <UButton v-if="!sonidoActivo" size="xl" color="warning" class="ml-auto" @click="activarSonido">Activar sonido</UButton>
      <span v-else class="ml-auto opacity-70">Sonido activado</span>
      <span v-if="estado === 'caido'" class="rounded-lg bg-amber-500 text-black px-3 py-2 font-semibold" role="status">Sin conexión</span>
    </div>
    <p v-if="error" class="text-error" role="alert">{{ error }}</p>
    <p v-if="!areas.length" class="opacity-70 text-center text-xl">No tienes ninguna área asignada. Pídeselo al administrador.</p>

    <div class="grid gap-4 grid-cols-[repeat(auto-fill,minmax(18rem,1fr))]">
      <article v-for="fs in tarjetas" :key="fs[0]!.comanda_id" class="rounded-2xl border-2 p-3 flex flex-col gap-2" :class="color(fs)">
        <header class="flex items-baseline justify-between gap-2">
          <h2 class="text-2xl font-bold">{{ mesaDe(fs[0]!) }}</h2>
          <span class="opacity-70">#{{ fs[0]!.comanda?.numero }}</span>
          <span v-if="area?.cronometro" class="text-xl font-semibold tabular-nums">{{ minutos(fs) }} min</span>
        </header>
        <button
          v-for="f in fs" :key="f.id" type="button"
          class="min-h-12 text-left rounded-lg px-3 py-2 flex items-center gap-2"
          :class="f.estado === 'lista' ? 'opacity-40' : f.estado === 'en_preparacion' ? 'bg-navy-600 text-white' : 'bg-elevated'"
          @click="mover(f)"
        >
          <span class="text-xl font-bold">{{ f.cantidad }}×</span>
          <span class="flex-1 text-lg leading-tight">{{ f.nombre }}<em v-if="f.nota" class="block text-warning not-italic">{{ f.nota }}</em></span>
          <span class="text-sm opacity-80">{{ textoEstado[f.estado] }}</span>
        </button>
        <UButton v-if="idsPara(fs).length" size="xl" color="primary" block @click="cambiar(idsPara(fs), siguienteDeTodas(fs))">
          {{ siguienteDeTodas(fs) === 'en_preparacion' ? 'Empezar todo' : 'Todo listo' }}
        </UButton>
      </article>
    </div>
    <p v-if="areas.length && !tarjetas.length" class="opacity-70 text-center text-xl py-10">Todo al día.</p>

    <section v-if="retenidas.length" class="flex flex-col gap-2">
      <h2 class="text-lg font-semibold opacity-80">Retenidas (esperan el «marchar»)</h2>
      <ul class="flex flex-wrap gap-2">
        <li v-for="f in retenidas" :key="f.id" class="rounded-lg border border-default px-3 py-2 opacity-70">
          {{ mesaDe(f) }} · pase {{ f.pase }} · {{ f.cantidad }}× {{ f.nombre }}
        </li>
      </ul>
    </section>
  </div>
</template>
