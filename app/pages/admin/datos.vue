<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'rol', roles: ['administrador'] })

interface Dia { dia: string, primera: string, ultima: string, comandas: number }
interface Empleado {
  id: string, apodo: string, rol: string, comandas: number, papel: number, tardias: number, lineas: number, unidades: number
  anuladas: number, urgentes: number, mesas: number, espera_media_min: number | null
  top_productos: { nombre: string, unidades: number }[], dias: Dia[]
}

const { $supabase } = useNuxtApp()
const periodo = ref<'hoy' | 'ayer' | '7' | '30'>('hoy')
const datos = ref<Empleado[]>([])
const error = ref('')
const cargando = ref(false)
const abierto = ref('')

const PERIODOS = [
  { id: 'hoy', t: 'Hoy' }, { id: 'ayer', t: 'Ayer' }, { id: '7', t: 'Últimos 7 días' }, { id: '30', t: 'Últimos 30 días' }
] as const
const rango = () => {
  const inicio = new Date()
  inicio.setHours(0, 0, 0, 0)
  const fin = new Date(inicio.getTime() + 86400000 - 1)
  if (periodo.value === 'ayer') { inicio.setDate(inicio.getDate() - 1); fin.setDate(fin.getDate() - 1) }
  if (periodo.value === '7') inicio.setDate(inicio.getDate() - 6)
  if (periodo.value === '30') inicio.setDate(inicio.getDate() - 29)
  return { p_desde: inicio.toISOString(), p_hasta: fin.toISOString() }
}
const cargar = async () => {
  cargando.value = true
  error.value = ''
  const { data, error: e } = await $supabase.rpc('datos_empleados', rango())
  if (e) error.value = e.message
  else datos.value = ((data ?? []) as Empleado[]).filter(x => x.comandas || x.lineas)
  cargando.value = false
}
watch(periodo, cargar)
onMounted(cargar)

const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
const fecha = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })
const ROL: Record<string, string> = { administrador: 'Administrador', encargado: 'Encargado', camarero: 'Camarero', preparacion: 'Preparación' }
</script>

<template>
  <section class="flex flex-col gap-4">
    <h1 class="text-2xl font-semibold">Datos del equipo</h1>
    <p class="rounded-lg border border-default p-3 text-sm opacity-80" role="note">
      Solo lo ves tú. Son datos de trabajo para organizar el servicio (comandas, tiempos, anulaciones…), no una clasificación de personas ni una evaluación.
      La hora de entrada y salida se deduce de la primera y la última comanda de cada día: la aplicación no registra cuándo inicia o cierra sesión cada persona.
      Tu equipo está informado de que la aplicación guarda estos datos.
    </p>

    <div class="flex flex-wrap gap-2">
      <UButton v-for="p in PERIODOS" :key="p.id" size="lg" :variant="periodo === p.id ? 'solid' : 'outline'" @click="periodo = p.id">{{ p.t }}</UButton>
    </div>
    <p v-if="error" class="text-red-600" role="alert">{{ error }}</p>
    <p v-if="cargando" class="opacity-70">Cargando…</p>
    <p v-else-if="!datos.length && !error" class="opacity-70 text-center py-6">Nadie ha tomado comandas en este periodo.</p>

    <ul class="flex flex-col gap-3">
      <li v-for="e in datos" :key="e.id" class="kx-tarjeta border border-default rounded-xl p-4 flex flex-col gap-3">
        <div class="flex items-baseline justify-between gap-2">
          <h2 class="text-xl font-semibold">{{ e.apodo }}</h2>
          <span class="text-sm opacity-70">{{ ROL[e.rol] ?? e.rol }}</span>
        </div>
        <dl class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          <div class="rounded-lg bg-elevated p-2"><dd class="text-2xl font-bold tabular-nums">{{ e.comandas }}</dd><dt class="text-xs opacity-70">comandas</dt></div>
          <div class="rounded-lg bg-elevated p-2"><dd class="text-2xl font-bold tabular-nums">{{ e.unidades }}</dd><dt class="text-xs opacity-70">unidades</dt></div>
          <div class="rounded-lg bg-elevated p-2"><dd class="text-2xl font-bold tabular-nums">{{ e.mesas }}</dd><dt class="text-xs opacity-70">mesas atendidas</dt></div>
          <div class="rounded-lg bg-elevated p-2"><dd class="text-2xl font-bold tabular-nums">{{ e.espera_media_min ?? '—' }}</dd><dt class="text-xs opacity-70">min de espera media</dt></div>
          <div class="rounded-lg bg-elevated p-2"><dd class="text-2xl font-bold tabular-nums">{{ e.anuladas }}</dd><dt class="text-xs opacity-70">líneas anuladas</dt></div>
          <div class="rounded-lg bg-elevated p-2"><dd class="text-2xl font-bold tabular-nums">{{ e.urgentes }}</dd><dt class="text-xs opacity-70">líneas urgentes</dt></div>
          <div class="rounded-lg bg-elevated p-2"><dd class="text-2xl font-bold tabular-nums">{{ e.papel }}</dd><dt class="text-xs opacity-70">de papel</dt></div>
          <div class="rounded-lg bg-elevated p-2"><dd class="text-2xl font-bold tabular-nums">{{ e.tardias }}</dd><dt class="text-xs opacity-70">enviadas tarde</dt></div>
        </dl>
        <div v-if="e.top_productos.length">
          <p class="text-sm font-medium">Lo que más ha pedido</p>
          <p class="opacity-80">{{ e.top_productos.map(p => `${p.nombre} (${p.unidades})`).join(' · ') }}</p>
        </div>
        <UButton variant="ghost" color="neutral" size="md" :trailing-icon="abierto === e.id ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'" @click="abierto = abierto === e.id ? '' : e.id">
          Horario por día
        </UButton>
        <table v-if="abierto === e.id" class="w-full text-left">
          <thead><tr class="text-sm opacity-70"><th class="font-normal">Día</th><th class="font-normal">Primera</th><th class="font-normal">Última</th><th class="font-normal text-right">Comandas</th></tr></thead>
          <tbody>
            <tr v-for="d in e.dias" :key="d.dia" class="border-t border-default">
              <td class="py-1 capitalize">{{ fecha(d.dia) }}</td><td>{{ hora(d.primera) }}</td><td>{{ hora(d.ultima) }}</td><td class="text-right tabular-nums">{{ d.comandas }}</td>
            </tr>
          </tbody>
        </table>
      </li>
    </ul>
  </section>
</template>
