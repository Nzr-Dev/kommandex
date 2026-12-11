<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'rol', roles: ['administrador'] })
interface Zona { id: string, nombre: string, orden: number }
interface Mesa { id: string, numero: string, zona_id: string | null, tipo: 'mesa' | 'barra' }
const zonas = useCrud<Zona>('zona')
const mesas = useCrud<Mesa>('mesa', 'numero')
const zonaNueva = ref('')
const mesaNueva = reactive({ numero: '', zona_id: '' as string, tipo: 'mesa' as 'mesa' | 'barra' })
onMounted(async () => { await Promise.all([zonas.cargar(), mesas.cargar()]) })

const addZona = async () => {
  if (!zonaNueva.value.trim()) return
  if (await zonas.crear({ nombre: zonaNueva.value.trim(), orden: zonas.lista.value.length })) zonaNueva.value = ''
}
const addMesa = async () => {
  if (!mesaNueva.numero.trim()) return
  if (await mesas.crear({ numero: mesaNueva.numero.trim(), zona_id: mesaNueva.zona_id || null, tipo: mesaNueva.tipo })) mesaNueva.numero = ''
}
const opcionesZona = computed(() => [{ label: 'Sin zona', value: '' }, ...zonas.lista.value.map(z => ({ label: z.nombre, value: z.id }))])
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
      <USelect v-model="mesaNueva.zona_id" size="xl" :items="opcionesZona" />
      <USelect v-model="mesaNueva.tipo" size="xl" :items="[{ label: 'Mesa', value: 'mesa' }, { label: 'Barra', value: 'barra' }]" />
      <UButton type="submit" size="xl" block>Añadir</UButton>
    </form>
    <p v-if="mesas.error.value" class="text-red-600" role="alert">{{ mesas.error.value }}</p>
    <ul class="grid grid-cols-2 gap-2">
      <li v-for="m in mesas.lista.value" :key="m.id" class="border border-default rounded-lg p-3 flex items-center justify-between">
        <span><strong>{{ m.numero }}</strong> · {{ m.tipo === 'barra' ? 'barra' : nombreZona(m.zona_id) }}</span>
        <UButton variant="ghost" color="error" aria-label="Borrar mesa" @click="mesas.borrar(m.id)">✕</UButton>
      </li>
    </ul>
  </section>
  </div>
</template>
