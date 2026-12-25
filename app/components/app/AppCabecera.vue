<script setup lang="ts">
// Cabecera común del personal: volver a la izquierda, nombre del local en el centro y menú de cuenta a la derecha.
defineProps<{ titulo?: string, atras?: { a: string, texto: string } }>()

const sesion = useSesionStore()
const { puede } = usePermisos()
const { nombreRol, cargar: cargarNombres } = useNombresRol()
const { oscuro, alternar: alternarTema } = useTema()
const vibracion = useVibracion()
const instalacion = useInstalar()
const route = useRoute()
onMounted(cargarNombres)

const enAdmin = computed(() => route.path.startsWith('/admin'))
// En Preparación y en la sala el interruptor del tema ya está en la cabecera
const temaEnCabecera = computed(() => route.path.startsWith('/pantalla') || route.path.startsWith('/sala'))
const items = computed(() => {
  const m = sesion.miembro
  const cuenta = [{ label: m ? `${m.apodo} · ${nombreRol(m.rol)}` : 'Cuenta', type: 'label' as const }]
  const ir = []
  if (m && m.rol !== 'preparacion') {
    if (enAdmin.value) ir.push({ label: 'Ir a la sala', icon: 'i-lucide-layout-grid', to: '/sala' })
    else if (puede('ventas.ver')) ir.push({ label: 'Ir a Administración', icon: 'i-lucide-settings', to: '/admin' })
  }
  const demo = sesion.negocio?.es_demo
    ? [{ label: 'Cambiar de perfil', icon: 'i-lucide-users', to: '/demo' }]
    : []
  const ajustes = [
    ...(temaEnCabecera.value
      ? []
      : [{
          label: oscuro.value ? 'Tema claro' : 'Tema oscuro',
          icon: oscuro.value ? 'i-lucide-sun' : 'i-lucide-moon',
          onSelect: (e: Event) => { e.preventDefault(); alternarTema() }
        }]),
    ...(vibracion.soportada()
      ? [{
          label: vibracion.activa.value ? 'Vibración: activada' : 'Vibración: apagada',
          icon: vibracion.activa.value ? 'i-lucide-vibrate' : 'i-lucide-vibrate-off',
          onSelect: (e: Event) => { e.preventDefault(); vibracion.alternar() }
        }]
      : []),
    ...(instalacion.instalada.value
      ? []
      : [{ label: 'Instalar la app', icon: 'i-lucide-download', onSelect: () => { void instalacion.instalar() } }]),
    {
      label: sesion.negocio?.es_demo ? 'Salir de la demo' : 'Cerrar sesión',
      icon: 'i-lucide-log-out',
      onSelect: () => { void sesion.salir() }
    }
  ]
  return [cuenta, [...ir, ...demo], ajustes].filter(g => g.length)
})
</script>

<template>
  <header class="grid grid-cols-[auto_1fr_auto] items-center gap-2 bg-(--kx-marino) text-white px-2 py-2 print:hidden">
    <UButton
      v-if="atras" :to="atras.a" color="neutral" variant="solid" size="xl"
      class="bg-white/15 text-white hover:bg-white/25 font-semibold" icon="i-lucide-arrow-left" :aria-label="`Volver: ${atras.texto}`"
    >{{ atras.texto }}</UButton>
    <NuxtLink v-else :to="enAdmin ? '/admin' : '/app'" class="flex items-center gap-2 px-2" aria-label="Inicio">
      <BaseLogoKommandex :tamano="36" />
    </NuxtLink>
    <h1 class="text-center font-semibold truncate text-[clamp(1rem,4.5vw,1.35rem)]">{{ titulo }}</h1>
    <div class="flex items-center gap-1">
      <slot name="derecha" />
      <UDropdownMenu :items="items" :content="{ align: 'end' }">
        <UButton color="neutral" variant="ghost" size="xl" icon="i-lucide-user-round" class="text-white hover:bg-white/15" aria-label="Menú de cuenta" />
      </UDropdownMenu>
    </div>
  </header>
</template>
