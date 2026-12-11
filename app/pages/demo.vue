<script setup lang="ts">
import { inicioDeRol, type Rol } from '~~/shared/permisos'

useHead({ title: 'Demo · Kommandex' })
const { $supabase } = useNuxtApp()
const sesion = useSesionStore()
const cargando = ref<Rol | null>(null)
const error = ref('')

const PERFILES: { rol: Rol, titulo: string, texto: string }[] = [
  { rol: 'camarero', titulo: 'Camarero', texto: 'Toma comandas desde el móvil, mira el mapa de mesas y cierra cuentas.' },
  { rol: 'preparacion', titulo: 'Cocina y barra', texto: 'Pantalla de preparación en tiempo real. Ábrela en otra ventana junto a la del camarero.' },
  { rol: 'encargado', titulo: 'Encargado', texto: 'Jornada, ventas, historial e inventario.' },
  { rol: 'administrador', titulo: 'Administrador', texto: 'Carta, mesas, mapa del salón y ajustes. No puede crear usuarios en la demo.' }
]

const entrar = async (rol: Rol) => {
  cargando.value = rol
  error.value = ''
  try {
    const t = await $fetch<{ access_token: string, refresh_token: string }>('/api/demo/entrar', { method: 'POST', body: { rol } })
    const { error: e } = await $supabase.auth.setSession(t)
    if (e) throw e
    await sesion.cargarMiembro()
    await navigateTo(inicioDeRol(rol))
  } catch (e) {
    error.value = (e as { statusMessage?: string }).statusMessage ?? 'No se pudo abrir la demo'
  } finally { cargando.value = null }
}
</script>

<template>
  <main class="min-h-dvh flex flex-col items-center gap-6 p-4 py-10 text-center">
    <BaseLogoKommandex :tamano="72" />
    <h1 class="text-2xl font-semibold">Prueba Kommandex</h1>
    <p class="max-w-prose opacity-80">
      Un bar ficticio con datos de ejemplo. Elige un perfil y entra sin registrarte.
      Los datos se reinician solos cada pocas horas, y los demás visitantes comparten la misma demo.
    </p>
    <p v-if="error" class="text-red-600" role="alert">{{ error }}</p>
    <ul class="grid w-full max-w-md gap-3">
      <li v-for="p in PERFILES" :key="p.rol" class="border border-default rounded-xl p-4 text-left flex flex-col gap-2">
        <strong>{{ p.titulo }}</strong>
        <span class="opacity-80 text-sm">{{ p.texto }}</span>
        <UButton size="xl" block :loading="cargando === p.rol" :disabled="!!cargando" @click="entrar(p.rol)">Entrar como {{ p.titulo.toLowerCase() }}</UButton>
      </li>
    </ul>
    <UButton to="/c/demo" variant="outline" size="lg">Ver la carta pública (QR)</UButton>
  </main>
</template>
