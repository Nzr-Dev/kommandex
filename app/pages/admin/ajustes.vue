<script setup lang="ts">
import { NOMBRES_ROL_POR_DEFECTO, ROLES, type Rol } from '~~/shared/permisos'
import type { FranjaHorario, HorarioLocal } from '~/stores/sesion'

definePageMeta({ layout: 'admin', middleware: 'rol', roles: ['administrador'] })
const { $supabase } = useNuxtApp()
const sesion = useSesionStore()
const form = reactive({
  nombre: '', modo_mesas: 'abierto', cierre_automatico_hora: '', alergia_activa: true,
  inventario_activo: false, tardia_minutos: '10',
  aviso_jornada: true, aviso_jornada_margen_min: '60', aviso_jornada_respaldo_horas: '18',
  nombres_roles: {} as Partial<Record<Rol, string>>
})
// Horario del local: solo sirve para que el aviso de «jornada sin cerrar» no moleste. 1 = lunes … 7 = domingo
const DIAS = [
  { n: '1', t: 'Lunes' }, { n: '2', t: 'Martes' }, { n: '3', t: 'Miércoles' }, { n: '4', t: 'Jueves' },
  { n: '5', t: 'Viernes' }, { n: '6', t: 'Sábado' }, { n: '7', t: 'Domingo' }
]
const horario = ref<HorarioLocal>({})
const franjas = (dia: string): FranjaHorario[] => horario.value[dia] ?? []
const addFranja = (dia: string) => { horario.value = { ...horario.value, [dia]: [...franjas(dia), { desde: '13:00', hasta: '16:00' }] } }
const quitarFranja = (dia: string, i: number) => { horario.value = { ...horario.value, [dia]: franjas(dia).filter((_, k) => k !== i) } }
const copiarALosDemas = (dia: string) => {
  const origen = franjas(dia).map(f => ({ ...f }))
  horario.value = Object.fromEntries(DIAS.map(d => [d.n, origen.map(f => ({ ...f }))]))
}
interface Excepcion { id: string, miembro_id: string | null, zona_id: string | null, modo: string }
const excepciones = ref<Excepcion[]>([])
const camareros = ref<{ id: string, apodo: string }[]>([])
const zonas = ref<{ id: string, nombre: string }[]>([])
const nueva = reactive({ tipo: 'camarero' as 'camarero' | 'zona', destino: '', modo: 'asignado' })
const MODOS = [
  { label: 'Abierto', value: 'abierto' },
  { label: 'Compartido', value: 'compartido' },
  { label: 'Asignado', value: 'asignado' }
]
const cargarExcepciones = async () => {
  const [e, c, z] = await Promise.all([
    $supabase.from('modo_mesas_excepcion').select('*'),
    $supabase.from('miembro').select('id, apodo').eq('rol', 'camarero'),
    $supabase.from('zona').select('id, nombre')
  ])
  excepciones.value = e.data ?? []
  camareros.value = c.data ?? []
  zonas.value = z.data ?? []
}
const addExcepcion = async () => {
  if (!nueva.destino) return
  const { error: e } = await $supabase.from('modo_mesas_excepcion').insert({
    negocio_id: sesion.miembro?.negocio_id,
    miembro_id: nueva.tipo === 'camarero' ? nueva.destino : null,
    zona_id: nueva.tipo === 'zona' ? nueva.destino : null,
    modo: nueva.modo
  })
  error.value = e?.message ?? ''
  nueva.destino = ''
  await cargarExcepciones()
}
const borrarExcepcion = async (id: string) => { await $supabase.from('modo_mesas_excepcion').delete().eq('id', id); await cargarExcepciones() }
const quien = (x: Excepcion) => x.miembro_id
  ? `Camarero ${camareros.value.find(c => c.id === x.miembro_id)?.apodo ?? ''}`
  : `Zona ${zonas.value.find(z => z.id === x.zona_id)?.nombre ?? ''}`
const mensaje = ref('')
const error = ref('')

onMounted(async () => {
  void cargarExcepciones()
  const { data } = await $supabase.from('negocio').select('*').maybeSingle()
  if (!data) return
  form.nombre = data.nombre
  form.modo_mesas = data.modo_mesas
  form.cierre_automatico_hora = data.cierre_automatico_hora?.slice(0, 5) ?? ''
  form.nombres_roles = { ...data.nombres_roles }
  form.alergia_activa = data.alergia_activa !== false
  form.inventario_activo = data.inventario_activo === true
  form.tardia_minutos = String(data.tardia_minutos ?? 10)
  form.aviso_jornada = data.aviso_jornada !== false
  form.aviso_jornada_margen_min = String(data.aviso_jornada_margen_min ?? 60)
  form.aviso_jornada_respaldo_horas = String(data.aviso_jornada_respaldo_horas ?? 18)
  horario.value = (data.horario ?? {}) as HorarioLocal
})

const { cargar: cargarNombres } = useNombresRol()
const guardar = async () => {
  mensaje.value = error.value = ''
  const nombres = Object.fromEntries(Object.entries(form.nombres_roles).filter(([, v]) => v && v.trim()))
  const { error: e } = await $supabase.from('negocio').update({
    nombre: form.nombre.trim(),
    modo_mesas: form.modo_mesas,
    cierre_automatico_hora: form.cierre_automatico_hora || null,
    nombres_roles: nombres,
    alergia_activa: form.alergia_activa,
    inventario_activo: form.inventario_activo,
    tardia_minutos: Math.min(120, Math.max(1, Math.round(Number(form.tardia_minutos) || 10))),
    aviso_jornada: form.aviso_jornada,
    aviso_jornada_margen_min: Math.min(480, Math.max(0, Math.round(Number(form.aviso_jornada_margen_min) || 0))),
    aviso_jornada_respaldo_horas: Math.min(72, Math.max(4, Math.round(Number(form.aviso_jornada_respaldo_horas) || 18))),
    // Solo se guardan las franjas completas y de días que existen
    horario: Object.fromEntries(DIAS.map(d => [d.n, franjas(d.n).filter(f => f.desde && f.hasta)]).filter(([, f]) => (f as FranjaHorario[]).length))
  }).eq('id', sesion.miembro?.negocio_id ?? '')
  if (e) error.value = e.message
  else {
    mensaje.value = 'Guardado'
    await cargarNombres()
    await sesion.cargarMiembro()
  }
}
</script>

<template>
  <form class="flex flex-col gap-6" @submit.prevent="guardar">
    <h1 class="text-2xl font-semibold">Ajustes del local</h1>

    <UInput v-model="form.nombre" size="xl" placeholder="Nombre del negocio" />

    <div class="flex flex-col gap-2">
      <h2 class="font-medium">Quién puede tocar las mesas</h2>
      <USelect
        v-model="form.modo_mesas" size="xl"
        :items="[
          { label: 'Abierto: todos tocan todo', value: 'abierto' },
          { label: 'Compartido: ven y añaden en todas, modifican solo lo suyo', value: 'compartido' },
          { label: 'Asignado: cada camarero solo ve sus mesas', value: 'asignado' }
        ]"
      />
    </div>

    <div class="flex flex-col gap-2">
      <h2 class="font-medium">Excepciones al modo de mesas</h2>
      <p class="opacity-70">Un camarero o una zona pueden tener un modo distinto. El del camarero manda sobre el de la zona.</p>
      <ul class="flex flex-col gap-2">
        <li v-for="x in excepciones" :key="x.id" class="flex items-center gap-2 kx-tarjeta border border-default rounded-lg p-2">
          <span class="flex-1">{{ quien(x) }}: <strong>{{ x.modo }}</strong></span>
          <UButton variant="ghost" color="error" aria-label="Quitar excepción" @click="borrarExcepcion(x.id)">✕</UButton>
        </li>
      </ul>
      <div class="grid grid-cols-2 gap-2">
        <USelect v-model="nueva.tipo" size="xl" :items="[{ label: 'Camarero', value: 'camarero' }, { label: 'Zona', value: 'zona' }]" @update:model-value="nueva.destino = ''" />
        <USelect
          v-model="nueva.destino" size="xl" placeholder="Elegir"
          :items="nueva.tipo === 'camarero' ? camareros.map(c => ({ label: c.apodo, value: c.id })) : zonas.map(z => ({ label: z.nombre, value: z.id }))"
        />
        <USelect v-model="nueva.modo" size="xl" :items="MODOS" />
        <UButton size="xl" variant="outline" :disabled="!nueva.destino" @click="addExcepcion">Añadir excepción</UButton>
      </div>
    </div>

    <div class="flex flex-col gap-2">
      <h2 class="font-medium">Cierre de jornada automático</h2>
      <p class="opacity-70">Déjalo vacío para cerrar solo a mano. Las mesas abiertas no se cierran: pasan a la jornada siguiente.</p>
      <UInput v-model="form.cierre_automatico_hora" size="xl" type="time" />
    </div>

    <div class="flex flex-col gap-2">
      <h2 class="font-medium">Aviso de alergia</h2>
      <p class="opacity-70">Añade un botón «Alergia» destacado a cada producto al tomar nota. En Preparación sale en rojo con un aviso muy visible.</p>
      <USwitch v-model="form.alergia_activa" label="Mostrar el botón de alergia" size="xl" />
    </div>

    <div class="flex flex-col gap-2">
      <h2 class="font-medium">Inventario</h2>
      <p class="opacity-70">Descuenta existencias al vender y avisa del stock bajo. Si tu local no lo necesita, déjalo apagado y no verás nada de inventario.</p>
      <USwitch v-model="form.inventario_activo" label="Usar el inventario" size="xl" />
    </div>

    <div class="flex flex-col gap-2">
      <h2 class="font-medium">Comandas guardadas sin conexión</h2>
      <p class="opacity-70">
        Si se cae internet, las comandas se guardan en el móvil. Cuando vuelva la conexión, las que llevan guardadas más de estos minutos no se envían solas:
        la app pregunta qué hacer con cada una (enviar a preparación, registrarla como ya servida o descartarla). Nada se borra sin que alguien lo decida.
      </p>
      <UInput v-model="form.tardia_minutos" size="xl" type="number" min="1" max="120" inputmode="numeric" class="max-w-40">
        <template #trailing><span class="text-sm opacity-70">minutos</span></template>
      </UInput>
    </div>

    <div class="flex flex-col gap-3">
      <h2 class="font-medium">Aviso de jornada sin cerrar</h2>
      <p class="opacity-70">
        Un recordatorio si se olvida cerrar la jornada. Nunca cierra nada solo ni bloquea el servicio: solo avisa.
        Con el horario del local el aviso es más preciso y no molesta si cierras de madrugada.
      </p>
      <USwitch v-model="form.aviso_jornada" label="Avisarme si se olvida cerrar la jornada" size="xl" />
      <template v-if="form.aviso_jornada">
        <div class="flex flex-col gap-1">
          <span class="text-sm">Esperar después del cierre del horario antes de avisar</span>
          <UInput v-model="form.aviso_jornada_margen_min" size="xl" type="number" min="0" max="480" inputmode="numeric" class="max-w-40">
            <template #trailing><span class="text-sm opacity-70">minutos</span></template>
          </UInput>
        </div>
        <div class="flex flex-col gap-1">
          <span class="text-sm">Sin horario: avisar cuando la jornada lleve abierta más de</span>
          <UInput v-model="form.aviso_jornada_respaldo_horas" size="xl" type="number" min="4" max="72" inputmode="numeric" class="max-w-40">
            <template #trailing><span class="text-sm opacity-70">horas</span></template>
          </UInput>
        </div>
        <div class="flex flex-col gap-2">
          <h3 class="font-medium">Horario del local (opcional)</h3>
          <p class="text-sm opacity-70">Si abres con jornada partida, añade varias franjas. Una franja que acaba pasada la medianoche (de 20:00 a 02:00) cuenta para el día en que empieza.</p>
          <div v-for="d in DIAS" :key="d.n" class="kx-tarjeta border border-default rounded-lg p-2 flex flex-col gap-2">
            <div class="flex items-center gap-2">
              <strong class="flex-1">{{ d.t }}</strong>
              <span v-if="!franjas(d.n).length" class="text-sm opacity-70">Sin horario</span>
              <UButton type="button" size="sm" variant="outline" color="neutral" @click="addFranja(d.n)">Añadir franja</UButton>
              <UButton v-if="franjas(d.n).length" type="button" size="sm" variant="ghost" color="neutral" @click="copiarALosDemas(d.n)">Copiar a todos</UButton>
            </div>
            <div v-for="(f, i) in franjas(d.n)" :key="i" class="flex items-center gap-2">
              <UInput v-model="f.desde" type="time" size="lg" aria-label="Desde" />
              <span>a</span>
              <UInput v-model="f.hasta" type="time" size="lg" aria-label="Hasta" />
              <UButton type="button" variant="ghost" color="error" aria-label="Quitar franja" @click="quitarFranja(d.n, i)">✕</UButton>
            </div>
          </div>
        </div>
      </template>
    </div>

    <div class="flex flex-col gap-2">
      <h2 class="font-medium">Nombres de los roles</h2>
      <UInput
        v-for="r in ROLES" :key="r" v-model="form.nombres_roles[r]" size="xl"
        :placeholder="NOMBRES_ROL_POR_DEFECTO[r]"
      />
    </div>

    <UButton type="submit" size="xl" block>Guardar</UButton>
    <p v-if="error" class="text-red-600" role="alert">{{ error }}</p>
    <p v-if="mensaje" role="status">{{ mensaje }}</p>
  </form>
</template>
