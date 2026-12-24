<script setup lang="ts">
import type { ProductoFila } from '~/components/admin/AdminProducto.vue'
import type { ValorAlergenos } from '~/components/admin/AdminAlergenos.vue'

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
// Al crear un producto se pregunta por los alérgenos; por defecto queda «Lo haré después»
const alergenosNuevo = ref<ValorAlergenos>({ alergenos: [], alergenos_revisado: false })
const pendientes = computed(() => productos.lista.value.filter(p => !p.alergenos_revisado).length)

onMounted(async () => { await Promise.all([categorias.cargar(), productos.cargar(), notas.cargar(), areas.cargar(), cargarVinculos()]) })

const addCat = async () => {
  if (catNueva.value.trim() && await categorias.crear({ nombre: catNueva.value.trim(), orden: categorias.lista.value.length })) catNueva.value = ''
}
// Ámbito de cada nota: sin vínculos vale para todo; si no, solo para sus categorías y productos
const { $supabase } = useNuxtApp()
const vinculosCat = ref<{ nota_id: string, categoria_id: string }[]>([])
const vinculosProd = ref<{ nota_id: string, producto_id: string }[]>([])
const cargarVinculos = async () => {
  const [c, p] = await Promise.all([$supabase.from('nota_rapida_categoria').select('nota_id, categoria_id'), $supabase.from('nota_rapida_producto').select('nota_id, producto_id')])
  vinculosCat.value = c.data ?? []
  vinculosProd.value = p.data ?? []
}
const editando = ref<string | null>(null)
const errorAmbito = ref('')
const ambitoTexto = (id: string) => {
  const c = vinculosCat.value.filter(v => v.nota_id === id).map(v => categorias.lista.value.find(x => x.id === v.categoria_id)?.nombre).filter(Boolean)
  const p = vinculosProd.value.filter(v => v.nota_id === id).map(v => productos.lista.value.find(x => x.id === v.producto_id)?.nombre).filter(Boolean)
  return c.length || p.length ? [...c, ...p].join(', ') : 'Todos los productos'
}
const marcada = (id: string, tipo: 'cat' | 'prod', destino: string) => tipo === 'cat'
  ? vinculosCat.value.some(v => v.nota_id === id && v.categoria_id === destino)
  : vinculosProd.value.some(v => v.nota_id === id && v.producto_id === destino)
const alternar = async (id: string, tipo: 'cat' | 'prod', destino: string) => {
  errorAmbito.value = ''
  const on = marcada(id, tipo, destino)
  const tabla = tipo === 'cat' ? 'nota_rapida_categoria' : 'nota_rapida_producto'
  const col = tipo === 'cat' ? 'categoria_id' : 'producto_id'
  const { error: e } = on
    ? await $supabase.from(tabla).delete().eq('nota_id', id).eq(col, destino)
    : await $supabase.from(tabla).insert({ nota_id: id, [col]: destino })
  if (e) errorAmbito.value = e.message
  await cargarVinculos()
}
const todos = async (id: string) => {
  await Promise.all([$supabase.from('nota_rapida_categoria').delete().eq('nota_id', id), $supabase.from('nota_rapida_producto').delete().eq('nota_id', id)])
  await cargarVinculos()
}
const addNota = async () => {
  if (notaNueva.value.trim() && await notas.crear({ texto: notaNueva.value.trim() })) notaNueva.value = ''
}
const addProducto = async () => {
  if (!prod.nombre.trim() || prod.precio === '') return
  const ok = await productos.crear({
    nombre: prod.nombre.trim(), precio: Number(prod.precio),
    categoria_id: prod.categoria_id || null, orden: productos.lista.value.length,
    alergenos: alergenosNuevo.value.alergenos, alergenos_revisado: alergenosNuevo.value.alergenos_revisado
  })
  if (ok) { prod.nombre = ''; prod.precio = ''; alergenosNuevo.value = { alergenos: [], alergenos_revisado: false } }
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
      <AdminAlergenos v-model="alergenosNuevo" class="col-span-2" />
      <UButton type="submit" size="xl" block class="col-span-2">Añadir producto</UButton>
    </form>
    <p v-if="productos.error.value" class="text-red-600" role="alert">{{ productos.error.value }}</p>
    <p v-if="pendientes" class="rounded-lg border border-amber-600 p-2 text-sm" role="status">
      {{ pendientes }} {{ pendientes === 1 ? 'producto tiene' : 'productos tienen' }} los alérgenos sin indicar. En la carta pública se avisa de que se consulte al personal.
    </p>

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
    <p class="opacity-70">Frases que el camarero añade con un toque. Cada una puede valer para todos los productos, para categorías o para productos concretos («sin cebolla» solo en hamburguesas).</p>
    <form class="flex gap-2" @submit.prevent="addNota">
      <UInput v-model="notaNueva" size="xl" class="flex-1" placeholder="Nueva nota" />
      <UButton type="submit" size="xl">Añadir</UButton>
    </form>
    <p class="rounded-lg border border-red-600 p-2 text-sm"><strong>Alergia</strong> es un botón fijo que sale primero en todos los productos (se desactiva en Ajustes).</p>
    <p v-if="errorAmbito" class="text-red-600" role="alert">{{ errorAmbito }}</p>
    <ul class="flex flex-col gap-2">
      <li v-for="n in notas.lista.value" :key="n.id" class="kx-tarjeta border border-default rounded-xl p-2 flex flex-col gap-2">
        <div class="flex items-center gap-2">
          <div class="flex-1">
            <strong>{{ n.texto }}</strong>
            <p class="text-sm opacity-70">Para: {{ ambitoTexto(n.id) }}</p>
          </div>
          <UButton variant="outline" color="neutral" @click="editando = editando === n.id ? null : n.id">{{ editando === n.id ? 'Cerrar' : 'Ámbito' }}</UButton>
          <UButton variant="ghost" color="error" aria-label="Borrar nota" @click="notas.borrar(n.id)">✕</UButton>
        </div>
        <div v-if="editando === n.id" class="flex flex-col gap-2">
          <UButton variant="soft" color="neutral" @click="todos(n.id)">Todos los productos</UButton>
          <p class="text-sm font-medium">Categorías</p>
          <div class="flex flex-wrap gap-2">
            <UButton v-for="c in categorias.lista.value" :key="c.id" size="sm" :variant="marcada(n.id, 'cat', c.id) ? 'solid' : 'outline'" @click="alternar(n.id, 'cat', c.id)">{{ c.nombre }}</UButton>
          </div>
          <p class="text-sm font-medium">Productos concretos</p>
          <div class="flex flex-wrap gap-2">
            <UButton v-for="p in productos.lista.value" :key="p.id" size="sm" :variant="marcada(n.id, 'prod', p.id) ? 'solid' : 'outline'" @click="alternar(n.id, 'prod', p.id)">{{ p.nombre }}</UButton>
          </div>
        </div>
      </li>
    </ul>
  </section>
  </div>
</template>
