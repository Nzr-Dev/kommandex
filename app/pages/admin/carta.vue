<script setup lang="ts">
import type { ProductoFila } from '~/components/admin/AdminProducto.vue'

definePageMeta({ layout: 'admin', middleware: 'rol', roles: ['administrador'] })
interface Cat { id: string, nombre: string, orden: number }
interface Nota { id: string, texto: string }
const categorias = useCrud<Cat>('categoria')
const productos = useCrud<ProductoFila & { orden: number }>('producto')
const notas = useCrud<Nota>('nota_rapida', 'texto')
const areas = useCrud<{ id: string, nombre: string, orden: number }>('area')

const catNueva = ref('')
const notaNueva = ref('')
const prod = reactive({ nombre: '', precio: '', categoria_id: '' })

onMounted(async () => { await Promise.all([categorias.cargar(), productos.cargar(), notas.cargar(), areas.cargar()]) })

const addCat = async () => {
  if (catNueva.value.trim() && await categorias.crear({ nombre: catNueva.value.trim(), orden: categorias.lista.value.length })) catNueva.value = ''
}
const addNota = async () => {
  if (notaNueva.value.trim() && await notas.crear({ texto: notaNueva.value.trim() })) notaNueva.value = ''
}
const addProducto = async () => {
  if (!prod.nombre.trim() || prod.precio === '') return
  const ok = await productos.crear({
    nombre: prod.nombre.trim(), precio: Number(prod.precio),
    categoria_id: prod.categoria_id || null, orden: productos.lista.value.length
  })
  if (ok) { prod.nombre = ''; prod.precio = '' }
}
// Reka UI no admite elementos con valor vacío: se usa un valor centinela
const SIN_CATEGORIA = '__ninguna__'
const opcionesCat = computed(() => [{ label: 'Sin categoría', value: SIN_CATEGORIA }, ...categorias.lista.value.map(c => ({ label: c.nombre, value: c.id }))])
const porCategoria = computed(() => {
  const grupos = categorias.lista.value.map(c => ({ id: c.id, nombre: c.nombre, items: productos.lista.value.filter(p => p.categoria_id === c.id) }))
  const sueltos = productos.lista.value.filter(p => !p.categoria_id || !categorias.lista.value.some(c => c.id === p.categoria_id))
  return sueltos.length ? [...grupos, { id: '', nombre: 'Sin categoría', items: sueltos }] : grupos
})
</script>

<template>
  <div class="flex flex-col gap-6">
  <section class="flex flex-col gap-4">
    <h1 class="text-2xl font-semibold">Categorías</h1>
    <form class="flex gap-2" @submit.prevent="addCat">
      <UInput v-model="catNueva" size="xl" class="flex-1" placeholder="Nueva categoría (Bebidas, Postres…)" />
      <UButton type="submit" size="xl">Añadir</UButton>
    </form>
    <ul class="flex flex-wrap gap-2">
      <li v-for="c in categorias.lista.value" :key="c.id" class="flex items-center gap-1 border border-default rounded-full pl-3">
        {{ c.nombre }}
        <UButton variant="ghost" color="error" aria-label="Borrar categoría" @click="categorias.borrar(c.id)">✕</UButton>
      </li>
    </ul>
  </section>

  <section class="flex flex-col gap-4">
    <h1 class="text-2xl font-semibold">Productos</h1>
    <p class="opacity-70">Los precios son finales, con IVA incluido, en euros.</p>
    <form class="grid grid-cols-2 gap-2" @submit.prevent="addProducto">
      <UInput v-model="prod.nombre" size="xl" placeholder="Nombre" class="col-span-2" />
      <UInput v-model="prod.precio" size="xl" type="number" step="0.01" min="0" placeholder="Precio €" />
      <USelect :model-value="prod.categoria_id || SIN_CATEGORIA" size="xl" :items="opcionesCat" @update:model-value="(v: string) => prod.categoria_id = v === SIN_CATEGORIA ? '' : v" />
      <UButton type="submit" size="xl" block class="col-span-2">Añadir producto</UButton>
    </form>
    <p v-if="productos.error.value" class="text-red-600" role="alert">{{ productos.error.value }}</p>

    <div v-for="g in porCategoria" :key="g.id || 'sin'" class="flex flex-col gap-2">
      <h2 class="text-lg font-medium">{{ g.nombre }}</h2>
      <ul class="flex flex-col gap-2">
        <AdminProducto
          v-for="p in g.items" :key="p.id" :producto="p" :areas="areas.lista.value" :categorias="categorias.lista.value"
          @cambiar="c => productos.actualizar(p.id, c)" @borrar="productos.borrar(p.id)"
        />
      </ul>
    </div>
  </section>

  <section class="flex flex-col gap-4">
    <h1 class="text-2xl font-semibold">Notas rápidas</h1>
    <p class="opacity-70">Frases que los camareros pueden añadir a cualquier línea con un toque («sin sal», «para llevar»).</p>
    <form class="flex gap-2" @submit.prevent="addNota">
      <UInput v-model="notaNueva" size="xl" class="flex-1" placeholder="Nueva nota" />
      <UButton type="submit" size="xl">Añadir</UButton>
    </form>
    <ul class="flex flex-wrap gap-2">
      <li v-for="n in notas.lista.value" :key="n.id" class="flex items-center gap-1 border border-default rounded-full pl-3">
        {{ n.texto }}
        <UButton variant="ghost" color="error" aria-label="Borrar nota" @click="notas.borrar(n.id)">✕</UButton>
      </li>
    </ul>
  </section>
  </div>
</template>
