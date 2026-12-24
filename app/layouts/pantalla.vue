<script setup lang="ts">
// Pantalla de Preparación: reloj grande en un espacio propio y, en la cabecera, sonido, tamaño del texto y tema.
const sesion = useSesionStore()
const ajustes = usePrepAjustes()
onMounted(ajustes.iniciar)
const areaNombre = useState<string>('kx-area-nombre', () => '')
const porcentaje = computed(() => `${Math.round(ajustes.escala.value * 100)} %`)
</script>

<template>
  <div class="min-h-dvh flex flex-col">
    <AppCabecera :titulo="`Preparación${areaNombre ? ` · ${areaNombre}` : ''} · ${sesion.miembro?.apodo ?? ''}`">
      <template #derecha>
        <!-- Estado siempre claro: «Sonido: Activado» o «Sonido: Desactivado». Se recuerda en este dispositivo. -->
        <ClientOnly>
          <UButton
            size="xl" :icon="ajustes.sonido.value ? 'i-lucide-volume-2' : 'i-lucide-volume-x'"
            :color="ajustes.sonido.value ? 'neutral' : 'warning'"
            :class="ajustes.sonido.value ? 'bg-white/15 text-white hover:bg-white/25' : ''"
            :aria-pressed="ajustes.sonido.value" @click="ajustes.alternarSonido"
          >
            <span class="hidden sm:inline">Sonido: {{ ajustes.sonido.value ? 'Activado' : 'Desactivado' }}</span>
            <span class="sm:hidden">{{ ajustes.sonido.value ? 'Sí' : 'No' }}</span>
          </UButton>
          <template #fallback><span class="inline-block w-24 h-10" /></template>
        </ClientOnly>
        <!-- Tamaño del texto de esta pantalla -->
        <div class="flex items-center gap-1" role="group" aria-label="Tamaño del texto">
          <UButton
            size="xl" color="neutral" class="bg-white/15 text-white hover:bg-white/25" icon="i-lucide-minus"
            aria-label="Texto más pequeño" @click="ajustes.menosTexto"
          />
          <ClientOnly><span class="min-w-12 text-center text-sm tabular-nums" aria-live="polite">{{ porcentaje }}</span></ClientOnly>
          <UButton
            size="xl" color="neutral" class="bg-white/15 text-white hover:bg-white/25" icon="i-lucide-plus"
            aria-label="Texto más grande" @click="ajustes.masTexto"
          />
        </div>
        <div class="px-2" title="Tema claro/oscuro"><BaseTema /></div>
        <div class="min-w-36 text-right pr-2" aria-label="Hora actual"><BaseReloj grande /></div>
      </template>
    </AppCabecera>
    <AppBannerDemo />
    <main class="flex-1 p-4" :style="{ zoom: ajustes.escala.value }"><slot /></main>
  </div>
</template>
