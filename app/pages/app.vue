<script setup lang="ts">
import { inicioDeRol } from '~~/shared/permisos'

// Punto de entrada de la aplicación instalada: lleva a cada persona a su pantalla.
definePageMeta({ layout: false })
const sesion = useSesionStore()
onMounted(async () => {
  await sesion.iniciar()
  await navigateTo(sesion.miembro ? inicioDeRol(sesion.miembro.rol) : '/entrar', { replace: true })
})
</script>

<template>
  <main class="min-h-dvh grid place-items-center text-navy-900 dark:text-white">
    <BaseLogoKommandex :tamano="72" />
  </main>
</template>
