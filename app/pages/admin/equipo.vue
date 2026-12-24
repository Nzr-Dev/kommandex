<script setup lang="ts">
import { crearEmpleadoSchema } from '~~/shared/schemas/acceso'
import type { Rol } from '~~/shared/permisos'

definePageMeta({ layout: 'admin', middleware: 'rol', roles: ['administrador'] })
interface Fila { id: string, usuario: string, apodo: string, rol: Rol, activo: boolean }

const { $supabase } = useNuxtApp()
const sesion = useSesionStore()
const equipo = ref<Fila[]>([])
const areas = ref<{ id: string, nombre: string }[]>([])
const asignadas = ref<{ miembro_id: string, area_id: string }[]>([])
const nuevo = reactive({ usuario: '', apodo: '', pin: '', rol: 'camarero' as 'encargado' | 'camarero' | 'preparacion' })
const pines = reactive<Record<string, string>>({})
const error = ref('')
const aviso = ref('')

const cargar = async () => {
  const [m, a, ma] = await Promise.all([
    $supabase.from('miembro').select('id, usuario, apodo, rol, activo').order('apodo'),
    $supabase.from('area').select('id, nombre').order('orden'),
    $supabase.from('miembro_area').select('miembro_id, area_id')
  ])
  equipo.value = (m.data ?? []) as Fila[]
  areas.value = a.data ?? []
  asignadas.value = ma.data ?? []
}
onMounted(cargar)

const aMensaje = (e: unknown) => (e as { statusMessage?: string, message?: string }).statusMessage ?? (e as Error).message

const crear = async () => {
  error.value = aviso.value = ''
  const r = crearEmpleadoSchema.safeParse(nuevo)
  if (!r.success) { error.value = r.error.issues[0]?.message ?? 'Datos no válidos'; return }
  try {
    await sesion.api('/api/equipo/crear', r.data)
    Object.assign(nuevo, { usuario: '', apodo: '', pin: '' })
    await cargar()
  } catch (e) { error.value = aMensaje(e) }
}
const cambiarPin = async (f: Fila) => {
  error.value = aviso.value = ''
  try {
    await sesion.api('/api/equipo/cambiar-pin', { miembroId: f.id, pin: pines[f.id] ?? '' })
    pines[f.id] = ''
    aviso.value = `PIN de ${f.apodo} cambiado`
  } catch (e) { error.value = aMensaje(e) }
}
const activar = async (f: Fila, v: boolean) => {
  const { error: e } = await $supabase.from('miembro').update({ activo: v }).eq('id', f.id)
  error.value = e?.message ?? ''
  await cargar()
}
const tieneArea = (m: string, a: string) => asignadas.value.some(x => x.miembro_id === m && x.area_id === a)
const marcarArea = async (m: string, a: string, on: boolean) => {
  const { error: e } = on
    ? await $supabase.from('miembro_area').insert({ miembro_id: m, area_id: a })
    : await $supabase.from('miembro_area').delete().eq('miembro_id', m).eq('area_id', a)
  error.value = e?.message ?? ''
  await cargar()
}
const { nombreRol, cargar: cargarNombres } = useNombresRol()
onMounted(cargarNombres)
</script>

<template>
  <div class="flex flex-col gap-6">
    <section class="flex flex-col gap-4">
      <h1 class="text-2xl font-semibold">Nuevo empleado</h1>
      <form class="grid grid-cols-2 gap-2" @submit.prevent="crear">
        <UInput v-model="nuevo.usuario" size="xl" placeholder="Usuario" autocapitalize="none" />
        <UInput v-model="nuevo.apodo" size="xl" placeholder="Nombre" />
        <UInput v-model="nuevo.pin" size="xl" placeholder="PIN (6 números)" inputmode="numeric" maxlength="6" />
        <USelect
          v-model="nuevo.rol" size="xl"
          :items="[{ label: nombreRol('camarero'), value: 'camarero' }, { label: nombreRol('preparacion'), value: 'preparacion' }, { label: nombreRol('encargado'), value: 'encargado' }]"
        />
        <UButton type="submit" size="xl" block class="col-span-2">Crear</UButton>
      </form>
      <p v-if="error" class="text-red-600" role="alert">{{ error }}</p>
      <p v-if="aviso" role="status">{{ aviso }}</p>
    </section>

    <section class="flex flex-col gap-3">
      <h1 class="text-2xl font-semibold">Equipo</h1>
      <ul class="flex flex-col gap-3">
        <li v-for="f in equipo" :key="f.id" class="kx-tarjeta border border-default rounded-lg p-3 flex flex-col gap-3">
          <div class="flex items-center gap-3">
            <div class="flex-1">
              <strong>{{ f.apodo }}</strong>
              <span class="opacity-70"> · {{ f.usuario }} · {{ nombreRol(f.rol) }}</span>
            </div>
            <USwitch v-if="f.rol !== 'administrador'" :model-value="f.activo" label="Activo" @update:model-value="(v: boolean) => activar(f, v)" />
          </div>
          <div v-if="f.rol === 'preparacion'" class="flex flex-wrap gap-4">
            <span class="opacity-70">Ve:</span>
            <UCheckbox
              v-for="a in areas" :key="a.id" :label="a.nombre" :model-value="tieneArea(f.id, a.id)"
              @update:model-value="(v: boolean | 'indeterminate') => marcarArea(f.id, a.id, v === true)"
            />
          </div>
          <form v-if="f.rol !== 'administrador'" class="flex gap-2" @submit.prevent="cambiarPin(f)">
            <UInput v-model="pines[f.id]" class="flex-1" size="lg" placeholder="Nuevo PIN" inputmode="numeric" maxlength="6" />
            <UButton type="submit" size="lg" variant="outline">Cambiar PIN</UButton>
          </form>
        </li>
      </ul>
    </section>
  </div>
</template>
