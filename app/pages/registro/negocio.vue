<script setup lang="ts">
import { crearNegocioSchema } from '~~/shared/schemas/acceso'
definePageMeta({ layout: 'publico' })

const sesion = useSesionStore()
const form = reactive({ nombre: '', apodo: '' })
const cargando = ref(false)
const error = ref('')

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
  <main class="flex-1 flex flex-col items-center justify-center gap-6 p-4">
    <h1 class="text-2xl font-semibold">Tu local</h1>
    <form class="flex flex-col gap-4 w-full max-w-sm" @submit.prevent="crear">
      <UInput v-model="form.nombre" size="xl" placeholder="Nombre del negocio" />
      <UInput v-model="form.apodo" size="xl" placeholder="Tu nombre" />
      <UButton type="submit" size="xl" block :loading="cargando">Crear</UButton>
    </form>
    <p v-if="error" class="text-error text-center" role="alert">{{ error }}</p>
  </main>
</template>
