<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'rol', roles: ['administrador'] })
interface Zona { id: string, nombre: string, orden: number }
interface Mesa { id: string, numero: string, zona_id: string | null, tipo: 'mesa' | 'barra' }
const zonas = useCrud<Zona>('zona')
const mesas = useCrud<Mesa>('mesa', 'numero')
interface Camarero { id: string, apodo: string }
const { $supabase } = useNuxtApp()
const camareros = ref<Camarero[]>([])
const asignadas = ref<{ mesa_id: string, miembro_id: string }[]>([])
const cargarAsignacion = async () => {
  const [c, a] = await Promise.all([
    $supabase.from('miembro').select('id, apodo').eq('rol', 'camarero').order('apodo'),
    $supabase.from('mesa_asignada').select('mesa_id, miembro_id')
  ])
  camareros.value = c.data ?? []
  asignadas.value = a.data ?? []
}
const asignada = (m: string, c: string) => asignadas.value.some(x => x.mesa_id === m && x.miembro_id === c)
const asignar = async (m: string, c: string, on: boolean) => {
  if (on) await $supabase.from('mesa_asignada').insert({ mesa_id: m, miembro_id: c })
  else await $supabase.from('mesa_asignada').delete().eq('mesa_id', m).eq('miembro_id', c)
  await cargarAsignacion()
}
const zonaNueva = ref('')
const mesaNueva = reactive({ numero: '', zona_id: '' as string, tipo: 'mesa' as 'mesa' | 'barra' })
onMounted(async () => { await Promise.all([zonas.cargar(), mesas.cargar(), cargarAsignacion()]) })

const addZona = async () => {
  if (!zonaNueva.value.trim()) return
  if (await zonas.crear({ nombre: zonaNueva.value.trim(), orden: zonas.lista.value.length })) zonaNueva.value = ''
}
const addMesa = async () => {
  if (!mesaNueva.numero.trim()) return
  if (await mesas.crear({ numero: mesaNueva.numero.trim(), zona_id: mesaNueva.zona_id || null, tipo: mesaNueva.tipo })) mesaNueva.numero = ''
}
// Reka UI no admite elementos con valor vacío: se usa un valor centinela
const SIN_ZONA = '__ninguna__'
const opcionesZona = computed(() => [{ label: 'Sin zona', value: SIN_ZONA }, ...zonas.lista.value.map(z => ({ label: z.nombre, value: z.id }))])
const nombreZona = (id: string | null) => zonas.lista.value.find(z => z.id === id)?.nombre ?? 'Sin zona'
</script>

<template>
  <div class="flex flex-col gap-6">
  <section class="flex flex-col gap-4">
    <h1 class="text-2xl font-semibold">Zonas</h1>
    <form class="flex gap-2" @submit.prevent="addZona">
      <UInput v-model="zonaNueva" size="xl" class="flex-1" placeholder="Nueva zona (Terraza, Salón…)" />
      <UButton type="submit" size="xl">Añadir</UButton>
    </form>
    <ul class="flex flex-wrap gap-2">
      <li v-for="z in zonas.lista.value" :key="z.id" class="flex items-center gap-1 border border-default rounded-full pl-3">
        {{ z.nombre }}
        <UButton variant="ghost" color="error" aria-label="Borrar zona" @click="zonas.borrar(z.id)">✕</UButton>
      </li>
    </ul>
  </section>

  <section class="flex flex-col gap-4">
    <h1 class="text-2xl font-semibold">Mesas y barra</h1>
    <form class="grid grid-cols-2 gap-2" @submit.prevent="addMesa">
      <UInput v-model="mesaNueva.numero" size="xl" placeholder="Número o nombre" />
      <USelect :model-value="mesaNueva.zona_id || SIN_ZONA" size="xl" :items="opcionesZona" @update:model-value="(v: string) => mesaNueva.zona_id = v === SIN_ZONA ? '' : v" />
      <USelect v-model="mesaNueva.tipo" size="xl" :items="[{ label: 'Mesa', value: 'mesa' }, { label: 'Barra', value: 'barra' }]" />
      <UButton type="submit" size="xl" block>Añadir</UButton>
    </form>
    <p v-if="mesas.error.value" class="text-red-600" role="alert">{{ mesas.error.value }}</p>
    <ul class="grid grid-cols-2 gap-2">
      <li v-for="m in mesas.lista.value" :key="m.id" class="kx-tarjeta border border-default rounded-lg p-3 flex items-center justify-between">
        <span><strong>{{ m.numero }}</strong> · {{ m.tipo === 'barra' ? 'barra' : nombreZona(m.zona_id) }}</span>
        <UButton variant="ghost" color="error" aria-label="Borrar mesa" @click="mesas.borrar(m.id)">✕</UButton>
      </li>
    </ul>
  </section>

    <section v-if="camareros.length && mesas.lista.value.length" class="flex flex-col gap-3">
      <h1 class="text-2xl font-semibold">Mesas asignadas</h1>
      <p class="opacity-70">Solo cuenta cuando el modo de mesas es «asignado» (en Ajustes, para todo el local o por camarero o zona).</p>
      <div v-for="c in camareros" :key="c.id" class="kx-tarjeta border border-default rounded-lg p-3 flex flex-col gap-2">
        <strong>{{ c.apodo }}</strong>
        <div class="flex flex-wrap gap-4">
          <UCheckbox
            v-for="m in mesas.lista.value" :key="m.id" :label="m.numero" :model-value="asignada(m.id, c.id)"
            @update:model-value="(v: boolean | 'indeterminate') => asignar(m.id, c.id, v === true)"
          />
        </div>
      </div>
    </section>
  </div>
</template>
