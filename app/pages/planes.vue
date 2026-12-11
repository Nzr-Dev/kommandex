<script setup lang="ts">
// Página ilustrativa: Kommandex es un proyecto de portfolio y no cobra nada.
useHead({ title: 'Planes · Kommandex' })
const PLANES = [
  { nombre: 'Local', precio: '0 €', detalle: 'Un negocio, todo el equipo', puntos: ['Comandas y preparación en tiempo real', 'Mapa de salón y reservas', 'Inventario con descuento automático', 'Historial y exportación CSV'] },
  { nombre: 'Grupo', precio: 'Próximamente', detalle: 'Varios locales', puntos: ['Todo lo del plan Local', 'Informes comparados entre locales', 'Carta compartida entre locales'] }
]
</script>

<template>
  <main class="min-h-dvh flex flex-col items-center gap-6 p-4 py-10 text-center">
    <BaseLogoKommandex :tamano="64" />
    <h1 class="text-2xl font-semibold">Planes</h1>
    <p class="max-w-prose opacity-80">
      Kommandex es un proyecto de portfolio: esta página es solo una maqueta, no hay cobros ni suscripciones reales.
    </p>
    <ul class="grid w-full max-w-3xl gap-4 sm:grid-cols-2">
      <li v-for="p in PLANES" :key="p.nombre" class="border border-default rounded-xl p-5 flex flex-col gap-3 text-left">
        <h2 class="text-xl font-semibold">{{ p.nombre }}</h2>
        <p class="text-3xl font-bold">{{ p.precio }}</p>
        <p class="opacity-70">{{ p.detalle }}</p>
        <ul class="list-disc pl-5 flex flex-col gap-1">
          <li v-for="x in p.puntos" :key="x">{{ x }}</li>
        </ul>
      </li>
    </ul>
    <div class="flex flex-wrap justify-center gap-3">
      <UButton to="/demo" size="xl">Probar la demo</UButton>
      <UButton to="/" size="xl" variant="outline">Volver</UButton>
    </div>
  </main>
</template>
