<script setup lang="ts">
import { inicioDeRol, type Rol } from '~~/shared/permisos'

definePageMeta({ layout: 'publico' })
useHead({ title: 'Demo · Kommandex' })
const { $supabase } = useNuxtApp()
const sesion = useSesionStore()

type Perfil = 'administrador' | 'encargado' | 'camarero' | 'cocina' | 'barra'
const cargando = ref<Perfil | null>(null)
const error = ref('')

const PERFILES: { perfil: Perfil, rol: Rol, titulo: string, texto: string, icono: string }[] = [
  { perfil: 'camarero', rol: 'camarero', titulo: 'Camarero', icono: 'i-lucide-smartphone', texto: 'Toma comandas desde el móvil, mira el mapa de mesas y cierra cuentas.' },
  { perfil: 'cocina', rol: 'preparacion', titulo: 'Preparación · Cocina', icono: 'i-lucide-chef-hat', texto: 'Solo ve los platos. Pedidos de ejemplo en marcha, con cronómetro.' },
  { perfil: 'barra', rol: 'preparacion', titulo: 'Preparación · Barra', icono: 'i-lucide-beer', texto: 'Solo ve las bebidas. Cada área está aislada de la otra.' },
  { perfil: 'encargado', rol: 'encargado', titulo: 'Encargado', icono: 'i-lucide-clipboard-list', texto: 'Jornada, ventas, historial, reservas e inventario.' },
  { perfil: 'administrador', rol: 'administrador', titulo: 'Administrador', icono: 'i-lucide-settings', texto: 'Carta, mesas, mapa del salón y ajustes. No puede crear usuarios en la demo.' }
]

const entrar = async (p: typeof PERFILES[number]) => {
  cargando.value = p.perfil
  error.value = ''
  try {
    const t = await $fetch<{ access_token: string, refresh_token: string }>('/api/demo/entrar', { method: 'POST', body: { perfil: p.perfil } })
    const { error: e } = await $supabase.auth.setSession(t)
    if (e) throw e
    await sesion.cargarMiembro()
    await navigateTo(inicioDeRol(p.rol))
  } catch (e) {
    error.value = (e as { statusMessage?: string }).statusMessage ?? 'No se pudo abrir la demo'
  } finally { cargando.value = null }
}
</script>

<template>
  <main class="flex-1 mx-auto w-full max-w-5xl flex flex-col items-center gap-6 p-4 py-12 text-center">
    <h1 class="text-3xl font-bold text-navy-900 dark:text-white">Prueba Kommandex</h1>
    <p class="max-w-prose text-muted">
      Un bar ficticio con datos de ejemplo. Elige un perfil y entra sin registrarte.
      Abre Camarero y Preparación en dos ventanas para ver cómo viaja un pedido.
      Los datos se reinician solos y los demás visitantes comparten la misma demo.
    </p>
    <p v-if="error" class="text-error" role="alert">{{ error }}</p>
    <ul class="grid w-full gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <li v-for="p in PERFILES" :key="p.perfil" class="rounded-2xl border border-default p-5 text-left flex flex-col gap-3">
        <span class="size-11 rounded-xl bg-navy-100 text-navy-800 grid place-items-center"><UIcon :name="p.icono" class="size-6" /></span>
        <strong class="text-lg text-navy-900 dark:text-white">{{ p.titulo }}</strong>
        <span class="text-muted text-sm flex-1">{{ p.texto }}</span>
        <UButton size="xl" block :loading="cargando === p.perfil" :disabled="!!cargando" @click="entrar(p)">Entrar</UButton>
      </li>
    </ul>
    <UButton to="/c/demo" variant="outline" size="lg">Ver la carta pública</UButton>
  </main>
</template>
