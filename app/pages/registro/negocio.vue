<script setup lang="ts">
import { crearNegocioSchema } from '~~/shared/schemas/acceso'
definePageMeta({ layout: 'publico' })

const sesion = useSesionStore()
const { $supabase } = useNuxtApp()
const form = reactive({ nombre: '', apodo: '' })
const cargando = ref(false)
const error = ref('')

// El nombre con el que te verá el equipo parte del que escribiste al registrarte
onMounted(async () => {
  const { data } = await $supabase.auth.getUser()
  const n = data.user?.user_metadata?.nombre
  if (typeof n === 'string' && !form.apodo) form.apodo = n.split(' ')[0] ?? n
})

const crear = async () => {
  error.value = ''
  const r = crearNegocioSchema.safeParse(form)
  if (!r.success) { error.value = r.error.issues[0]?.message ?? 'Datos no válidos'; return }
  cargando.value = true
  try {
    await sesion.api('/api/auth/crear-negocio', r.data)
    await sesion.cargarMiembro()
    await navigateTo('/admin')
  } catch (e) {
    error.value = (e as { statusMessage?: string }).statusMessage ?? 'No se pudo crear el negocio'
  } finally { cargando.value = false }
}
</script>

<template>
  <main class="flex-1 flex flex-col items-center gap-6 px-4 py-10 md:py-14">
    <div class="flex flex-col items-center gap-3 text-center text-navy-900 dark:text-white">
      <BaseLogoKommandex :tamano="72" />
      <h1 class="text-3xl font-bold">Tu local</h1>
      <p class="text-muted">Último paso: dinos cómo se llama tu negocio.</p>
    </div>
    <form class="w-full max-w-md rounded-2xl border border-default p-6 shadow-sm flex flex-col gap-4" @submit.prevent="crear">
      <UInput v-model="form.nombre" size="xl" placeholder="Nombre del negocio" />
      <UInput v-model="form.apodo" size="xl" placeholder="Cómo te llamamos en el servicio (ej. Ana)" />
      <UButton type="submit" size="xl" block :loading="cargando">Crear</UButton>
      <p v-if="error" class="text-error text-center" role="alert">{{ error }}</p>
    </form>
  </main>
</template>
