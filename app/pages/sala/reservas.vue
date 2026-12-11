<script setup lang="ts">
import { fechaCorta, horaCorta } from '~/utils/csv'

definePageMeta({ layout: 'sala', middleware: 'rol', roles: ['camarero', 'encargado', 'administrador'] })
type EstadoReserva = 'pendiente' | 'llegada' | 'cancelada' | 'no_vino'
interface Reserva {
  id: string, nombre: string, personas: number, fecha_hora: string, mesa_id: string | null
  estado: EstadoReserva, telefono: string | null, notas: string | null
}

const { $supabase } = useNuxtApp()
const sesion = useSesionStore()
const reservas = ref<Reserva[]>([])
const mesas = ref<{ id: string, numero: string }[]>([])
const error = ref('')
const aviso = ref('')

const hoy = () => {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 10)
}
const dia = ref(hoy())
const nueva = reactive({ nombre: '', personas: '2', hora: '21:00', mesa_id: '', telefono: '', notas: '' })

const cargar = async () => {
  const desde = new Date(`${dia.value}T00:00:00`)
  const hasta = new Date(desde)
  hasta.setDate(hasta.getDate() + 1)
  const [r, m] = await Promise.all([
    $supabase.from('reserva').select('*').gte('fecha_hora', desde.toISOString()).lt('fecha_hora', hasta.toISOString()).order('fecha_hora'),
    $supabase.from('mesa').select('id, numero').order('numero')
  ])
  error.value = r.error?.message ?? ''
  reservas.value = (r.data ?? []) as Reserva[]
  mesas.value = (m.data ?? []) as { id: string, numero: string }[]
}
onMounted(cargar)
watch(dia, cargar)

const numeroMesa = (id: string | null) => mesas.value.find(m => m.id === id)?.numero ?? ''

const crear = async () => {
  aviso.value = ''
  const personas = Number(nueva.personas)
  if (!nueva.nombre.trim() || !personas || personas < 1) return
  const cuando = new Date(`${dia.value}T${nueva.hora}:00`)
  // Aviso (no bloquea) si la misma mesa ya tiene otra reserva a menos de 90 minutos
  if (nueva.mesa_id) {
    const choca = reservas.value.find(r => r.mesa_id === nueva.mesa_id && r.estado === 'pendiente'
      && Math.abs(new Date(r.fecha_hora).getTime() - cuando.getTime()) < 90 * 60000)
    if (choca) aviso.value = `La mesa ${numeroMesa(nueva.mesa_id)} ya tiene la reserva de ${choca.nombre} a las ${horaCorta(choca.fecha_hora)}.`
  }
  const { error: e } = await $supabase.from('reserva').insert({
    negocio_id: sesion.miembro?.negocio_id,
    nombre: nueva.nombre.trim(),
    personas,
    fecha_hora: cuando.toISOString(),
    mesa_id: nueva.mesa_id || null,
    telefono: nueva.telefono.trim() || null,
    notas: nueva.notas.trim() || null,
    creada_por: sesion.miembro?.id ?? null
  })
  error.value = e?.message ?? ''
  if (e) return
  Object.assign(nueva, { nombre: '', personas: '2', mesa_id: '', telefono: '', notas: '' })
  await cargar()
}

const cambiar = async (id: string, estado: EstadoReserva) => {
  const { error: e } = await $supabase.from('reserva').update({ estado }).eq('id', id)
  error.value = e?.message ?? ''
  await cargar()
}
const borrar = async (id: string) => {
  const { error: e } = await $supabase.from('reserva').delete().eq('id', id)
  error.value = e?.message ?? ''
  await cargar()
}

const ETIQUETA: Record<EstadoReserva, string> = { pendiente: 'Pendiente', llegada: 'Llegó', cancelada: 'Cancelada', no_vino: 'No vino' }
const pendientes = computed(() => reservas.value.filter(r => r.estado === 'pendiente').length)
</script>

<template>
  <div class="space-y-4 p-4">
    <header class="flex items-center justify-between gap-3">
      <h1 class="text-xl font-bold">Reservas</h1>
      <input v-model="dia" type="date" class="rounded-md border border-default bg-default p-2" aria-label="Día">
    </header>

    <p v-if="error" class="text-error" role="alert">{{ error }}</p>

    <form class="grid grid-cols-2 gap-2 rounded-lg border border-default p-3" @submit.prevent="crear">
      <input v-model="nueva.nombre" placeholder="Nombre" required class="col-span-2 rounded-md border border-default bg-default p-2">
      <input v-model="nueva.personas" type="number" min="1" inputmode="numeric" aria-label="Personas" class="rounded-md border border-default bg-default p-2">
      <input v-model="nueva.hora" type="time" required aria-label="Hora" class="rounded-md border border-default bg-default p-2">
      <select v-model="nueva.mesa_id" aria-label="Mesa" class="rounded-md border border-default bg-default p-2">
        <option value="">Sin mesa</option>
        <option v-for="m in mesas" :key="m.id" :value="m.id">Mesa {{ m.numero }}</option>
      </select>
      <input v-model="nueva.telefono" type="tel" placeholder="Teléfono" class="rounded-md border border-default bg-default p-2">
      <input v-model="nueva.notas" placeholder="Notas (alergias, celebración…)" class="col-span-2 rounded-md border border-default bg-default p-2">
      <UButton type="submit" size="xl" block class="col-span-2">Añadir reserva</UButton>
      <p v-if="aviso" class="col-span-2 text-sm text-warning" role="status">{{ aviso }}</p>
    </form>

    <p class="text-sm opacity-70">{{ fechaCorta(`${dia}T12:00:00`) }} · {{ pendientes }} pendientes</p>
    <p v-if="!reservas.length" class="opacity-70">No hay reservas este día.</p>

    <ul class="space-y-2">
      <li v-for="r in reservas" :key="r.id" class="rounded-lg border border-default p-3" :class="{ 'opacity-60': r.estado !== 'pendiente' }">
        <div class="flex items-baseline justify-between gap-2">
          <span class="font-semibold">{{ horaCorta(r.fecha_hora) }} · {{ r.nombre }}</span>
          <span class="text-sm">{{ r.personas }} pers.<template v-if="r.mesa_id"> · Mesa {{ numeroMesa(r.mesa_id) }}</template></span>
        </div>
        <p v-if="r.telefono" class="text-sm opacity-80">{{ r.telefono }}</p>
        <p v-if="r.notas" class="text-sm opacity-80">{{ r.notas }}</p>
        <p class="mt-1 text-sm">Estado: {{ ETIQUETA[r.estado] }}</p>
        <div class="mt-2 flex flex-wrap gap-2">
          <template v-if="r.estado === 'pendiente'">
            <UButton size="lg" @click="cambiar(r.id, 'llegada')">Llegó</UButton>
            <UButton size="lg" variant="outline" @click="cambiar(r.id, 'cancelada')">Cancelar</UButton>
            <UButton size="lg" variant="outline" @click="cambiar(r.id, 'no_vino')">No vino</UButton>
          </template>
          <UButton v-else size="lg" variant="outline" @click="cambiar(r.id, 'pendiente')">Reabrir</UButton>
          <UButton size="lg" variant="ghost" color="error" @click="borrar(r.id)">Borrar</UButton>
        </div>
      </li>
    </ul>
  </div>
</template>
