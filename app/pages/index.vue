<script setup lang="ts">
const { t } = useI18n()
useHead({ title: 'Kommandex' })
</script>

<template>
  <main class="min-h-dvh flex flex-col items-center justify-center gap-6 p-4 text-center">
    <BaseLogoKommandex :tamano="96" />
    <h1 class="text-3xl font-semibold">{{ t('app.nombre') }}</h1>
    <p class="max-w-prose opacity-80">{{ t('app.lema') }}</p>
  </main>
</template>
