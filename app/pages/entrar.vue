<script setup lang="ts">
import { entrarEmpleadoSchema } from '~~/shared/schemas/acceso'

definePageMeta({ layout: 'publico' })
useHead({ title: 'Iniciar sesión · Kommandex' })

const { $supabase } = useNuxtApp()
const sesion = useSesionStore()
const ruta = useRoute()
const modo = ref<'empleado' | 'admin'>('empleado')
const cargando = ref(false)
const error = ref('')

const emp = reactive({ codigoLocal: '', usuario: '', pin: '' })
const adm = reactive({ email: '', password: '' })
const recordado = ref(false)
const cambiandoLocal = ref(false)

onMounted(() => {
  try {
    const c = localStorage.getItem('kx-local')
    if (c) { emp.codigoLocal = c; recordado.value = true }
  } catch { /* sin almacenamiento: se pide el código */ }
})

const aviso = computed(() => ruta.query.aviso === 'suscribir')
// Solo se vuelve a rutas internas
const destino = computed(() => {
  const v = String(ruta.query.volver ?? '')
  return v.startsWith('/') && !v.startsWith('//') ? v : '/app'
})

const entrarEmpleado = async () => {
  error.value = ''
  const r = entrarEmpleadoSchema.safeParse(emp)
  if (!r.success) { error.value = r.error.issues[0]?.message ?? 'Datos no válidos'; return }
  cargando.value = true
  try {
    const t = await $fetch<{ access_token: string, refresh_token: string }>('/api/auth/entrar', { method: 'POST', body: r.data })
    await $supabase.auth.setSession(t)
    await sesion.cargarMiembro()
    try { localStorage.setItem('kx-local', r.data.codigoLocal) } catch { /* no pasa nada */ }
    await navigateTo(destino.value)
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
  await navigateTo(destino.value)
}
</script>

<template>
  <main class="flex-1 flex flex-col items-center gap-6 px-4 py-10 md:py-14">
    <div class="flex flex-col items-center gap-3 text-center text-navy-900 dark:text-white">
      <BaseLogoKommandex :tamano="72" />
      <h1 class="text-3xl font-bold">Bienvenido de nuevo</h1>
      <p class="text-muted">Entra para tomar comandas, atender la preparación o gestionar tu local.</p>
    </div>

    <div class="w-full max-w-md rounded-2xl border border-default p-6 shadow-sm flex flex-col gap-5">
      <p v-if="aviso" class="rounded-lg bg-navy-50 text-navy-900 border border-navy-200 p-3 text-center" role="status">
        Para suscribirte debes iniciar sesión o registrarte.
        <NuxtLink :to="{ path: '/registro', query: ruta.query }" class="underline font-semibold">Crear cuenta</NuxtLink>
      </p>

      <div class="grid grid-cols-2 gap-2">
        <UButton size="xl" :variant="modo === 'empleado' ? 'solid' : 'outline'" block @click="modo = 'empleado'">Empleado</UButton>
        <UButton size="xl" :variant="modo === 'admin' ? 'solid' : 'outline'" block @click="modo = 'admin'">Administrador</UButton>
      </div>

      <form v-if="modo === 'empleado'" class="flex flex-col gap-4" @submit.prevent="entrarEmpleado">
        <p v-if="recordado && !cambiandoLocal" class="flex items-center justify-between rounded-lg border border-default px-3 py-2">
          <span>Local: <strong>{{ emp.codigoLocal }}</strong></span>
          <button type="button" class="underline text-sm" @click="cambiandoLocal = true">Cambiar</button>
        </p>
        <UInput v-else v-model="emp.codigoLocal" size="xl" placeholder="Código de local" autocapitalize="none" autocomplete="off" />
        <UInput v-model="emp.usuario" size="xl" placeholder="Usuario" autocapitalize="none" autocomplete="username" />
        <UInput v-model="emp.pin" size="xl" placeholder="PIN (6 números)" type="password" inputmode="numeric" maxlength="6" autocomplete="current-password" />
        <UButton type="submit" size="xl" block :loading="cargando">Entrar</UButton>
        <p class="text-sm text-muted text-center">El código de local te lo da tu encargado. Solo se pide la primera vez. Si olvidas tu PIN, pídele que te lo cambie.</p>
        <p class="text-xs text-muted text-center">Tu negocio guarda datos de tu trabajo en la aplicación (comandas, tiempos y horario) para organizar el servicio.</p>
      </form>

      <form v-else class="flex flex-col gap-4" @submit.prevent="entrarAdmin">
        <UInput v-model="adm.email" size="xl" type="email" placeholder="Correo" autocomplete="email" />
        <UInput v-model="adm.password" size="xl" type="password" placeholder="Contraseña" autocomplete="current-password" />
        <UButton type="submit" size="xl" block :loading="cargando">Entrar</UButton>
        <NuxtLink to="/recuperar" class="text-center underline text-sm">¿Has olvidado la contraseña?</NuxtLink>
        <NuxtLink :to="{ path: '/registro', query: ruta.query }" class="text-center underline">Crear un negocio</NuxtLink>
      </form>

      <p v-if="error" class="text-error text-center" role="alert">{{ error }}</p>
    </div>
    <UButton to="/demo" variant="link" color="neutral">¿Solo quieres mirar? Probar la demo</UButton>
  </main>
</template>
