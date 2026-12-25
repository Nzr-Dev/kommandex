<script setup lang="ts">
import type { ValorAlergenos } from './AdminAlergenos.vue'

export interface ProductoFila {
  id: string, nombre: string, precio: number, categoria_id: string | null
  estado: 'disponible' | 'agotado' | 'oculto', imagen: string | null
  alergenos: string[], alergenos_revisado: boolean, tiempo_prep_min: number | null
}
interface Grupo { id: string, nombre: string, obligatorio: boolean }
interface Opcion { id: string, grupo_id: string, nombre: string, suplemento: number }

const props = defineProps<{
  producto: ProductoFila
  areas: { id: string, nombre: string }[]
  categorias: { id: string, nombre: string }[]
}>()
const emit = defineEmits<{ cambiar: [cambios: Partial<ProductoFila>], borrar: [] }>()

const { $supabase } = useNuxtApp()
const sesion = useSesionStore()
const abierto = ref(false)
const error = ref('')
const asignadas = ref<string[]>([])
const grupos = ref<Grupo[]>([])
const opciones = ref<Opcion[]>([])
const grupoNuevo = ref('')
interface Consumo { articulo_id: string, cantidad: number }
const articulos = ref<{ id: string, nombre: string, unidad: string }[]>([])
const consumos = ref<Consumo[]>([])
const articuloNuevo = reactive({ id: '', cantidad: '1' })
const opcionNueva = reactive<Record<string, { nombre: string, suplemento: string }>>({})

const cargarDetalle = async () => {
  const [a, g, ar, co] = await Promise.all([
    $supabase.from('producto_area').select('area_id').eq('producto_id', props.producto.id),
    $supabase.from('modificador_grupo').select('*').eq('producto_id', props.producto.id),
    $supabase.from('articulo').select('id, nombre, unidad').order('nombre'),
    $supabase.from('producto_articulo').select('articulo_id, cantidad').eq('producto_id', props.producto.id)
  ])
  articulos.value = ar.data ?? []
  consumos.value = ((co.data ?? []) as Consumo[]).map(x => ({ ...x, cantidad: Number(x.cantidad) }))
  asignadas.value = (a.data ?? []).map(x => x.area_id)
  grupos.value = (g.data ?? []) as Grupo[]
  const ids = grupos.value.map(x => x.id)
  const { data: o } = ids.length ? await $supabase.from('modificador_opcion').select('*').in('grupo_id', ids) : { data: [] }
  opciones.value = (o ?? []) as Opcion[]
}
watch(abierto, v => { if (v) void cargarDetalle() })

const marcarArea = async (areaId: string, on: boolean) => {
  const q = on
    ? $supabase.from('producto_area').insert({ producto_id: props.producto.id, area_id: areaId })
    : $supabase.from('producto_area').delete().eq('producto_id', props.producto.id).eq('area_id', areaId)
  const { error: e } = await q
  error.value = e?.message ?? ''
  await cargarDetalle()
}

const anadirGrupo = async () => {
  if (!grupoNuevo.value.trim()) return
  const { error: e } = await $supabase.from('modificador_grupo').insert({ producto_id: props.producto.id, nombre: grupoNuevo.value.trim() })
  error.value = e?.message ?? ''
  grupoNuevo.value = ''
  await cargarDetalle()
}
const borrarGrupo = async (id: string) => { await $supabase.from('modificador_grupo').delete().eq('id', id); await cargarDetalle() }
const obligatorio = async (g: Grupo, v: boolean) => { await $supabase.from('modificador_grupo').update({ obligatorio: v }).eq('id', g.id); await cargarDetalle() }
const anadirOpcion = async (g: Grupo) => {
  const o = opcionNueva[g.id]
  if (!o?.nombre.trim()) return
  const { error: e } = await $supabase.from('modificador_opcion').insert({ grupo_id: g.id, nombre: o.nombre.trim(), suplemento: Number(o.suplemento || 0) })
  error.value = e?.message ?? ''
  opcionNueva[g.id] = { nombre: '', suplemento: '' }
  await cargarDetalle()
}
const borrarOpcion = async (id: string) => { await $supabase.from('modificador_opcion').delete().eq('id', id); await cargarDetalle() }

const anadirConsumo = async () => {
  const c = Number(articuloNuevo.cantidad.replace(',', '.'))
  if (!articuloNuevo.id || !(c > 0)) return
  const { error: e } = await $supabase.from('producto_articulo').upsert({ producto_id: props.producto.id, articulo_id: articuloNuevo.id, cantidad: c })
  error.value = e?.message ?? ''
  articuloNuevo.id = ''
  await cargarDetalle()
}
const quitarConsumo = async (articuloId: string) => {
  await $supabase.from('producto_articulo').delete().eq('producto_id', props.producto.id).eq('articulo_id', articuloId)
  await cargarDetalle()
}
const nombreArticulo = (id: string) => articulos.value.find(a => a.id === id)
const subirImagen = async (e: Event) => {
  const archivo = (e.target as HTMLInputElement).files?.[0]
  if (!archivo || !sesion.miembro) return
  try {
    const blob = await reducirImagen(archivo)
    const ruta = `${sesion.miembro.negocio_id}/${props.producto.id}-${Date.now()}.webp`
    const { error: e1 } = await $supabase.storage.from('productos').upload(ruta, blob, { contentType: 'image/webp' })
    if (e1) throw e1
    emit('cambiar', { imagen: $supabase.storage.from('productos').getPublicUrl(ruta).data.publicUrl })
  } catch (err) { error.value = (err as Error).message }
}
// Reka UI no admite elementos con valor vacío: se usa un valor centinela
const SIN_CATEGORIA = '__ninguna__'
const opcionesCategoria = computed(() => [{ label: 'Sin categoría', value: SIN_CATEGORIA }, ...props.categorias.map(c => ({ label: c.nombre, value: c.id }))])
</script>

<template>
  <li class="kx-tarjeta border border-default rounded-lg">
    <button type="button" class="w-full flex items-center gap-3 p-3 text-left min-h-12" @click="abierto = !abierto">
      <img v-if="producto.imagen" :src="producto.imagen" alt="" class="size-10 rounded object-cover">
      <span class="flex-1 font-medium">{{ producto.nombre }}</span>
      <span>{{ producto.precio.toFixed(2) }} €</span>
      <span v-if="producto.estado !== 'disponible'" class="text-sm opacity-70">{{ producto.estado }}</span>
      <UBadge v-if="!producto.alergenos_revisado" color="warning" variant="subtle" size="sm">Alérgenos pendientes</UBadge>
    </button>

    <div v-if="abierto" class="p-3 pt-0 flex flex-col gap-4">
      <div class="grid grid-cols-2 gap-2">
        <UInput :model-value="producto.nombre" size="xl" @change="(e: Event) => emit('cambiar', { nombre: (e.target as HTMLInputElement).value })" />
        <UInput :model-value="producto.precio" size="xl" type="number" step="0.01" min="0" @change="(e: Event) => emit('cambiar', { precio: Number((e.target as HTMLInputElement).value) })" />
        <UInput
          :model-value="String(producto.tiempo_prep_min ?? '')" size="xl" type="number" min="1" placeholder="Minutos (tiempo del área)"
          aria-label="Tiempo de preparación en minutos, opcional"
          @change="(e: Event) => { const v = Number((e.target as HTMLInputElement).value); emit('cambiar', { tiempo_prep_min: v > 0 ? Math.round(v) : null }) }"
        />
        <USelect :model-value="producto.categoria_id ?? SIN_CATEGORIA" size="xl" :items="opcionesCategoria" @update:model-value="(v: string) => emit('cambiar', { categoria_id: v === SIN_CATEGORIA ? null : v })" />
        <USelect
          :model-value="producto.estado" size="xl"
          :items="[{ label: 'Disponible', value: 'disponible' }, { label: 'Agotado', value: 'agotado' }, { label: 'Oculto', value: 'oculto' }]"
          @update:model-value="(v: string) => emit('cambiar', { estado: v as ProductoFila['estado'] })"
        />
      </div>

      <div>
        <p class="font-medium mb-2">Se prepara en</p>
        <div class="flex flex-wrap gap-4">
          <UCheckbox
            v-for="a in areas" :key="a.id" :label="a.nombre" :model-value="asignadas.includes(a.id)"
            @update:model-value="(v: boolean | 'indeterminate') => marcarArea(a.id, v === true)"
          />
          <span v-if="!areas.length" class="opacity-70">Crea primero las áreas.</span>
        </div>
      </div>

      <AdminAlergenos
        :model-value="{ alergenos: producto.alergenos ?? [], alergenos_revisado: producto.alergenos_revisado }"
        @update:model-value="(v: ValorAlergenos) => emit('cambiar', { alergenos: v.alergenos, alergenos_revisado: v.alergenos_revisado })"
      />

      <div>
        <p class="font-medium mb-2">Imagen</p>
        <input type="file" accept="image/*" class="min-h-12" @change="subirImagen">
      </div>

      <div class="flex flex-col gap-3">
        <p class="font-medium">Modificadores</p>
        <div v-for="g in grupos" :key="g.id" class="kx-tarjeta border border-default rounded-lg p-3 flex flex-col gap-2">
          <div class="flex items-center gap-3">
            <strong class="flex-1">{{ g.nombre }}</strong>
            <USwitch :model-value="g.obligatorio" label="Obligatorio" @update:model-value="(v: boolean) => obligatorio(g, v)" />
            <UButton variant="ghost" color="error" aria-label="Borrar grupo" @click="borrarGrupo(g.id)">✕</UButton>
          </div>
          <ul class="flex flex-wrap gap-2">
            <li v-for="o in opciones.filter(x => x.grupo_id === g.id)" :key="o.id" class="flex items-center gap-1 border border-default rounded-full pl-3">
              {{ o.nombre }}<span v-if="o.suplemento"> +{{ Number(o.suplemento).toFixed(2) }} €</span>
              <UButton variant="ghost" color="error" aria-label="Borrar opción" @click="borrarOpcion(o.id)">✕</UButton>
            </li>
          </ul>
          <form class="flex gap-2" @submit.prevent="anadirOpcion(g)">
            <UInput v-model="(opcionNueva[g.id] ??= { nombre: '', suplemento: '' }).nombre" class="flex-1" size="lg" placeholder="Opción" />
            <UInput v-model="opcionNueva[g.id]!.suplemento" class="w-28" size="lg" type="number" step="0.01" min="0" placeholder="+ €" />
            <UButton type="submit" size="lg">Añadir</UButton>
          </form>
        </div>
        <form class="flex gap-2" @submit.prevent="anadirGrupo">
          <UInput v-model="grupoNuevo" class="flex-1" size="lg" placeholder="Nuevo grupo (Punto de la carne, Tamaño…)" />
          <UButton type="submit" size="lg" variant="outline">Añadir grupo</UButton>
        </form>
      </div>

      <div v-if="articulos.length" class="flex flex-col gap-2">
        <p class="font-medium">Consume del inventario (por unidad vendida)</p>
        <ul class="flex flex-wrap gap-2">
          <li v-for="c in consumos" :key="c.articulo_id" class="flex items-center gap-1 border border-default rounded-full pl-3">
            {{ c.cantidad }} {{ nombreArticulo(c.articulo_id)?.unidad }} de {{ nombreArticulo(c.articulo_id)?.nombre }}
            <UButton variant="ghost" color="error" aria-label="Quitar consumo" @click="quitarConsumo(c.articulo_id)">✕</UButton>
          </li>
        </ul>
        <form class="flex gap-2" @submit.prevent="anadirConsumo">
          <USelect v-model="articuloNuevo.id" class="flex-1" size="lg" placeholder="Artículo" :items="articulos.map(a => ({ label: a.nombre, value: a.id }))" />
          <UInput v-model="articuloNuevo.cantidad" class="w-24" size="lg" inputmode="decimal" />
          <UButton type="submit" size="lg">Añadir</UButton>
        </form>
      </div>

      <p v-if="error" class="text-red-600" role="alert">{{ error }}</p>
      <UButton color="error" variant="outline" size="lg" @click="emit('borrar')">Borrar producto</UButton>
    </div>
  </li>
</template>
