<script setup lang="ts">
import { entrarEmpleadoSchema } from '~~/shared/schemas/acceso'

const { $supabase } = useNuxtApp()
const sesion = useSesionStore()
const modo = ref<'empleado' | 'admin'>('empleado')
const cargando = ref(false)
const error = ref('')

const emp = reactive({ codigoLocal: '', usuario: '', pin: '' })
const adm = reactive({ email: '', password: '' })

const entrarEmpleado = async () => {
  error.value = ''
  const r = entrarEmpleadoSchema.safeParse(emp)
  if (!r.success) { error.value = r.error.issues[0]?.message ?? 'Datos no válidos'; return }
  cargando.value = true
  try {
    const t = await $fetch<{ access_token: string, refresh_token: string }>('/api/auth/entrar', { method: 'POST', body: r.data })
    await $supabase.auth.setSession(t)
    await sesion.cargarMiembro()
    await navigateTo('/')
  } catch (e) {
    error.value = (e as { statusMessage?: string }).statusMessage ?? 'No se pudo entrar'
  } finally { cargando.value = false }
}

const entrarAdmin = async () => {
  error.value = ''
  cargando.value = true
  const { error: e } = await $supabase.auth.signInWithPassword(adm)
  cargando.value = false
  if (e) { error.value = 'Correo o contraseña incorrectos'; return }
  await sesion.cargarMiembro()
  await navigateTo('/')
}
</script>

<template>
  <main class="min-h-dvh flex flex-col items-center justify-center gap-6 p-4">
    <BaseLogoKommandex :tamano="72" />
    <div class="grid grid-cols-2 gap-2 w-full max-w-sm">
      <UButton size="xl" :variant="modo === 'empleado' ? 'solid' : 'outline'" block @click="modo = 'empleado'">Empleado</UButton>
      <UButton size="xl" :variant="modo === 'admin' ? 'solid' : 'outline'" block @click="modo = 'admin'">Administrador</UButton>
    </div>

    <form v-if="modo === 'empleado'" class="flex flex-col gap-4 w-full max-w-sm" @submit.prevent="entrarEmpleado">
      <UInput v-model="emp.codigoLocal" size="xl" placeholder="Código de local" autocapitalize="none" autocomplete="off" />
      <UInput v-model="emp.usuario" size="xl" placeholder="Usuario" autocapitalize="none" autocomplete="username" />
      <UInput v-model="emp.pin" size="xl" placeholder="PIN (6 números)" type="password" inputmode="numeric" maxlength="6" autocomplete="current-password" />
      <UButton type="submit" size="xl" block :loading="cargando">Entrar</UButton>
    </form>

    <form v-else class="flex flex-col gap-4 w-full max-w-sm" @submit.prevent="entrarAdmin">
      <UInput v-model="adm.email" size="xl" type="email" placeholder="Correo" autocomplete="email" />
      <UInput v-model="adm.password" size="xl" type="password" placeholder="Contraseña" autocomplete="current-password" />
      <UButton type="submit" size="xl" block :loading="cargando">Entrar</UButton>
      <NuxtLink to="/registro" class="text-center underline">Crear un negocio</NuxtLink>
    </form>

    <p v-if="error" class="text-red-600 text-center" role="alert">{{ error }}</p>
  </main>
</template>
