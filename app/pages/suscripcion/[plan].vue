<script setup lang="ts">
definePageMeta({ layout: 'publico' })
useHead({ title: 'Suscripción · Kommandex' })
const ruta = useRoute()
const NOMBRES: Record<string, string> = { gratis: 'Básico', profesional: 'Profesional', cadena: 'Cadena' }
const plan = computed(() => NOMBRES[String(ruta.params.plan)])
if (!plan.value) await navigateTo('/#planes', { replace: true })
</script>

<template>
  <main class="flex-1 grid place-items-center p-6 py-16">
    <div class="max-w-md w-full text-center flex flex-col items-center gap-5 rounded-3xl border border-default p-8 shadow-lg">
      <span class="size-16 rounded-full bg-navy-900 text-white grid place-items-center"><UIcon name="i-lucide-check" class="size-9" /></span>
      <h1 class="text-2xl font-bold text-navy-900 dark:text-white">¡Te has suscrito correctamente!</h1>
      <p class="text-muted">Gracias por elegir el plan <strong>{{ plan }}</strong>. Es una simulación de portfolio: no se ha cobrado nada.</p>
      <div class="flex flex-wrap justify-center gap-3">
        <UButton to="/#planes" size="xl" variant="outline" icon="i-lucide-arrow-left">Volver a los planes</UButton>
        <UButton to="/app" size="xl">Ir a mi panel</UButton>
      </div>
    </div>
  </main>
</template>
