<script setup lang="ts">
import { NOMBRES_ROL_POR_DEFECTO, ROLES, type Rol } from '~~/shared/permisos'

definePageMeta({ layout: 'admin', middleware: 'rol', roles: ['administrador'] })
const { $supabase } = useNuxtApp()
const sesion = useSesionStore()
const form = reactive({
  nombre: '', modo_mesas: 'abierto', cierre_automatico_hora: '', alergia_activa: true,
  nombres_roles: {} as Partial<Record<Rol, string>>
})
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
    alergia_activa: form.alergia_activa
  }).eq('id', sesion.miembro?.negocio_id ?? '')
  if (e) error.value = e.message
  else {
    mensaje.value = 'Guardado'
    await cargarNombres()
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
        <li v-for="x in excepciones" :key="x.id" class="flex items-center gap-2 border border-default rounded-lg p-2">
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
