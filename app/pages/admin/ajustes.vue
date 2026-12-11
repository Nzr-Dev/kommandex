<script setup lang="ts">
import { NOMBRES_ROL_POR_DEFECTO, ROLES, type Rol } from '~~/shared/permisos'

definePageMeta({ layout: 'admin', middleware: 'rol', roles: ['administrador'] })
const { $supabase } = useNuxtApp()
const sesion = useSesionStore()
const form = reactive({
  nombre: '', modo_mesas: 'abierto', cierre_automatico_hora: '',
  nombres_roles: {} as Partial<Record<Rol, string>>
})
const mensaje = ref('')
const error = ref('')

onMounted(async () => {
  const { data } = await $supabase.from('negocio').select('*').maybeSingle()
  if (!data) return
  form.nombre = data.nombre
  form.modo_mesas = data.modo_mesas
  form.cierre_automatico_hora = data.cierre_automatico_hora?.slice(0, 5) ?? ''
  form.nombres_roles = { ...data.nombres_roles }
})

const guardar = async () => {
  mensaje.value = error.value = ''
  const nombres = Object.fromEntries(Object.entries(form.nombres_roles).filter(([, v]) => v && v.trim()))
  const { error: e } = await $supabase.from('negocio').update({
    nombre: form.nombre.trim(),
    modo_mesas: form.modo_mesas,
    cierre_automatico_hora: form.cierre_automatico_hora || null,
    nombres_roles: nombres
  }).eq('id', sesion.miembro?.negocio_id ?? '')
  if (e) error.value = e.message
  else mensaje.value = 'Guardado'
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
      <h2 class="font-medium">Cierre de jornada automático</h2>
      <p class="opacity-70">Déjalo vacío para cerrar solo a mano. Las mesas abiertas no se cierran: pasan a la jornada siguiente.</p>
      <UInput v-model="form.cierre_automatico_hora" size="xl" type="time" />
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
