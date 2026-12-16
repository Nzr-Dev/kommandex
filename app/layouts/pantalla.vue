<script setup lang="ts">
// Pantalla de Preparación: reloj grande en un espacio propio, y en la cabecera el sonido y el tema.
const sesion = useSesionStore()
const sonido = useState('prep-sonido', () => false)
const activar = () => window.dispatchEvent(new CustomEvent('kx-activar-sonido'))
</script>

<template>
  <div class="min-h-dvh flex flex-col">
    <AppCabecera :titulo="`Preparación · ${sesion.miembro?.apodo ?? ''}`">
      <template #derecha>
        <UButton
          v-if="!sonido" size="xl" color="warning" icon="i-lucide-volume-2" class="hidden sm:inline-flex" @click="activar"
        >Activar sonido</UButton>
        <UButton v-else size="xl" variant="ghost" color="neutral" icon="i-lucide-volume-2" class="hidden sm:inline-flex text-white" disabled>Sonido activado</UButton>
        <UButton
          v-if="!sonido" size="xl" color="warning" icon="i-lucide-volume-2" class="sm:hidden" aria-label="Activar sonido" @click="activar"
        />
        <div class="px-2" title="Tema claro/oscuro"><BaseTema /></div>
        <div class="min-w-36 text-right pr-2" aria-label="Hora actual"><BaseReloj grande /></div>
      </template>
    </AppCabecera>
    <AppBannerDemo />
    <main class="flex-1 p-4"><slot /></main>
  </div>
</template>
