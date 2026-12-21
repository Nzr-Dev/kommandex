<script setup lang="ts">
import type { CartaPublica } from '~~/shared/cartaAspecto'

// Carta pública del QR único del local. Todas las mesas usan el mismo QR.
const ruta = useRoute()
const { data: carta, error } = await useFetch<CartaPublica>(`/api/publico/carta/${String(ruta.params.codigo)}`)
useHead({ title: () => `Carta · ${carta.value?.nombre ?? ''}` })
</script>

<template>
  <p v-if="error || !carta" class="text-center py-20 opacity-80">No hemos encontrado esta carta.</p>
  <CartaVista v-else :carta="carta" />
</template>
