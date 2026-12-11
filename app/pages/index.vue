<script setup lang="ts">
import { inicioDeRol } from '~~/shared/permisos'

const { t } = useI18n()
const sesion = useSesionStore()
useHead({ title: 'Kommandex' })

onMounted(async () => {
  await sesion.iniciar()
  if (sesion.miembro) await navigateTo(inicioDeRol(sesion.miembro.rol))
})
</script>

<template>
  <main class="min-h-dvh flex flex-col items-center justify-center gap-6 p-4 text-center">
    <BaseLogoKommandex :tamano="96" />
    <h1 class="text-3xl font-semibold">{{ t('app.nombre') }}</h1>
    <p class="max-w-prose opacity-80">{{ t('app.lema') }}</p>
    <div class="flex flex-wrap justify-center gap-3">
      <UButton to="/entrar" size="xl">Entrar</UButton>
      <UButton to="/registro" size="xl" variant="outline">Crear un negocio</UButton>
      <UButton to="/demo" size="xl" variant="ghost">Probar la demo</UButton>
      <UButton to="/planes" size="xl" variant="ghost">Planes</UButton>
    </div>
  </main>
</template>
