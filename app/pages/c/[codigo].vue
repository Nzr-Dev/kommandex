<script setup lang="ts">
interface Opcion { nombre: string, suplemento: number }
interface Producto { id: string, nombre: string, precio: number, imagen: string | null, agotado: boolean, opciones: { grupo: string, opciones: Opcion[] }[] }
interface Carta { nombre: string, categorias: { id: string, nombre: string, productos: Producto[] }[] }

const ruta = useRoute()
const mesa = computed(() => (typeof ruta.query.mesa === 'string' ? ruta.query.mesa.slice(0, 12) : ''))
const { data: carta, error } = await useFetch<Carta>(`/api/publico/carta/${String(ruta.params.codigo)}`)
useHead({ title: () => `Carta · ${carta.value?.nombre ?? ''}` })
const eur = (n: number) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(n)
</script>

<template>
  <main class="mx-auto w-full max-w-2xl p-4 pb-12 flex flex-col gap-6">
    <p v-if="error || !carta" class="text-center py-20 opacity-80">No hemos encontrado esta carta.</p>
    <template v-else>
      <header class="text-center pt-4">
        <h1 class="text-3xl font-semibold">{{ carta.nombre }}</h1>
        <p v-if="mesa" class="font-medium">Mesa {{ mesa }}</p>
        <p class="opacity-70 text-sm">Precios con IVA incluido</p>
      </header>
      <section v-for="c in carta.categorias" :key="c.id" class="flex flex-col gap-3">
        <h2 class="text-xl font-semibold border-b border-default pb-1">{{ c.nombre }}</h2>
        <article v-for="p in c.productos" :key="p.id" class="flex gap-3 items-start" :class="{ 'opacity-50': p.agotado }">
          <img v-if="p.imagen" :src="p.imagen" alt="" loading="lazy" class="size-16 rounded-lg object-cover shrink-0">
          <div class="flex-1">
            <div class="flex justify-between gap-2">
              <strong>{{ p.nombre }}</strong>
              <span class="whitespace-nowrap">{{ eur(p.precio) }}</span>
            </div>
            <p v-if="p.agotado" class="text-sm">Agotado</p>
            <p v-for="g in p.opciones" :key="g.grupo" class="text-sm opacity-70">
              {{ g.grupo }}: {{ g.opciones.map(o => o.suplemento ? `${o.nombre} (+${eur(o.suplemento)})` : o.nombre).join(', ') }}
            </p>
          </div>
        </article>
      </section>
    </template>
  </main>
</template>
