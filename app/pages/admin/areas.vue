<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'rol', roles: ['administrador'] })
interface Area { id: string, nombre: string, orden: number, cronometro: boolean, umbral_min: number | null, sonido: boolean }
const { lista, error, cargar, crear, actualizar, borrar } = useCrud<Area>('area')
const nombre = ref('')
onMounted(cargar)
const anadir = async () => {
  if (!nombre.value.trim()) return
  if (await crear({ nombre: nombre.value.trim(), orden: lista.value.length })) nombre.value = ''
}
const umbral = (a: Area, v: string | number) => actualizar(a.id, { umbral_min: v === '' || Number(v) <= 0 ? null : Number(v) })
</script>

<template>
  <section class="flex flex-col gap-4">
    <h1 class="text-2xl font-semibold">Áreas de preparación</h1>
    <p class="opacity-70">Cada producto va a una o más áreas (cocina, barra…). Cada área solo ve lo suyo.</p>
    <form class="flex gap-2" @submit.prevent="anadir">
      <UInput v-model="nombre" size="xl" class="flex-1" placeholder="Nueva área (p. ej. Cocina)" />
      <UButton type="submit" size="xl">Añadir</UButton>
    </form>
    <p v-if="error" class="text-red-600" role="alert">{{ error }}</p>
    <ul class="flex flex-col gap-3">
      <li v-for="a in lista" :key="a.id" class="kx-tarjeta border border-default rounded-lg p-3 flex flex-col gap-3">
        <div class="flex gap-2">
          <UInput :model-value="a.nombre" size="xl" class="flex-1" @change="(e: Event) => actualizar(a.id, { nombre: (e.target as HTMLInputElement).value })" />
          <UButton size="xl" color="error" variant="outline" aria-label="Borrar" @click="borrar(a.id)">Borrar</UButton>
        </div>
        <USwitch :model-value="a.cronometro" label="Cronómetro de espera" @update:model-value="(v: boolean) => actualizar(a.id, { cronometro: v })" />
        <UInput
          v-if="a.cronometro" :model-value="String(a.umbral_min ?? '')" type="number" min="1" size="xl"
          placeholder="Tiempo de preparación en minutos (opcional)" @change="(e: Event) => umbral(a, (e.target as HTMLInputElement).value)"
        />
        <p v-if="a.cronometro" class="text-sm opacity-70">
          Los pedidos se ven en gris hasta ese tiempo, en verde hasta un 25 % más, en amarillo hasta un 50 % más y en rojo a partir de ahí.
        </p>
        <USwitch :model-value="a.sonido" label="Sonido con cada comanda nueva" @update:model-value="(v: boolean) => actualizar(a.id, { sonido: v })" />
      </li>
    </ul>
  </section>
</template>
