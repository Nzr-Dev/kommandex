<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'rol', roles: ['administrador'] })
type Forma = 'cuadrada' | 'redonda' | 'rectangular'
interface Perfil { id: string, nombre: string, activo: boolean }
interface PM { perfil_id: string, mesa_id: string, x: number, y: number, ancho: number, alto: number, forma: Forma }
interface Mesa { id: string, numero: string, tipo: 'mesa' | 'barra' }

const { $supabase } = useNuxtApp()
const sesion = useSesionStore()
const perfiles = ref<Perfil[]>([])
const mesas = ref<Mesa[]>([])
const colocadas = ref<PM[]>([])
const perfilId = ref('')
const elegida = ref('')
const nombreNuevo = ref('')
const asientos = ref('6')
const error = ref('')
const lienzo = ref<HTMLElement | null>(null)

const cargarPerfiles = async () => {
  const [p, m] = await Promise.all([
    $supabase.from('perfil_salon').select('*').order('nombre'),
    $supabase.from('mesa').select('id, numero, tipo').order('numero')
  ])
  perfiles.value = p.data ?? []
  mesas.value = (m.data ?? []) as Mesa[]
  if (!perfiles.value.some(x => x.id === perfilId.value)) perfilId.value = perfiles.value.find(x => x.activo)?.id ?? perfiles.value[0]?.id ?? ''
}
const cargarPlano = async () => {
  if (!perfilId.value) { colocadas.value = []; return }
  const { data } = await $supabase.from('perfil_mesa').select('*').eq('perfil_id', perfilId.value)
  colocadas.value = ((data ?? []) as PM[]).map(x => ({ ...x, x: Number(x.x), y: Number(x.y), ancho: Number(x.ancho), alto: Number(x.alto) }))
}
onMounted(async () => { await cargarPerfiles(); await cargarPlano() })
watch(perfilId, () => { elegida.value = ''; void cargarPlano() })

const fallo = (e: { message: string } | null) => { error.value = e?.message ?? ''; return !e }

const crearPerfil = async () => {
  if (!nombreNuevo.value.trim()) return
  const { error: e } = await $supabase.from('perfil_salon').insert({ negocio_id: sesion.miembro?.negocio_id, nombre: nombreNuevo.value.trim(), activo: !perfiles.value.length })
  if (fallo(e)) nombreNuevo.value = ''
  await cargarPerfiles()
  perfilId.value = perfiles.value.find(p => p.nombre === (e ? '' : perfiles.value.at(-1)?.nombre))?.id ?? perfilId.value
}
const activar = async () => { fallo((await $supabase.rpc('activar_perfil', { p_perfil: perfilId.value })).error); await cargarPerfiles() }
const duplicar = async () => {
  const origen = perfiles.value.find(p => p.id === perfilId.value)
  if (!origen) return
  const { data, error: e } = await $supabase.from('perfil_salon')
    .insert({ negocio_id: sesion.miembro?.negocio_id, nombre: `${origen.nombre} (copia)` }).select().single()
  if (!fallo(e) || !data) return
  if (colocadas.value.length) {
    fallo((await $supabase.from('perfil_mesa').insert(colocadas.value.map(c => ({ ...c, perfil_id: data.id })))).error)
  }
  await cargarPerfiles()
  perfilId.value = data.id
}
const borrarPerfil = async () => {
  if (!window.confirm('¿Borrar este perfil?')) return
  fallo((await $supabase.from('perfil_salon').delete().eq('id', perfilId.value)).error)
  perfilId.value = ''
  await cargarPerfiles()
}

const altoDe = (c: PM) => (c.forma === 'redonda' ? c.ancho * 4 / 3 : c.alto)
const libres = computed(() => mesas.value.filter(m => !colocadas.value.some(c => c.mesa_id === m.id)))
const nombreMesa = (id: string) => mesas.value.find(m => m.id === id)?.numero ?? '?'
const sel = computed(() => colocadas.value.find(c => c.mesa_id === elegida.value) ?? null)

const colocar = async (m: Mesa) => {
  fallo((await $supabase.from('perfil_mesa').insert({
    perfil_id: perfilId.value, mesa_id: m.id, x: 50, y: 50, ancho: m.tipo === 'barra' ? 7 : 12, alto: m.tipo === 'barra' ? 9 : 16,
    forma: m.tipo === 'barra' ? 'redonda' : 'cuadrada'
  })).error)
  await cargarPlano()
  elegida.value = m.id
}
const quitar = async () => {
  fallo((await $supabase.from('perfil_mesa').delete().eq('perfil_id', perfilId.value).eq('mesa_id', elegida.value)).error)
  elegida.value = ''
  await cargarPlano()
}
const cambiar = async (cambios: Partial<PM>) => {
  if (!sel.value) return
  Object.assign(sel.value, cambios)
  fallo((await $supabase.from('perfil_mesa').update(cambios).eq('perfil_id', perfilId.value).eq('mesa_id', sel.value.mesa_id)).error)
}

// Arrastrar con el dedo o el ratón
let arrastre: { id: string } | null = null
const bajar = (e: PointerEvent, id: string) => {
  elegida.value = id
  arrastre = { id }
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}
const mover = (e: PointerEvent) => {
  if (!arrastre || !lienzo.value) return
  const r = lienzo.value.getBoundingClientRect()
  const c = colocadas.value.find(x => x.mesa_id === arrastre!.id)
  if (!c) return
  // El centro se limita para que la mesa entera quede dentro del plano
  const mx = c.ancho / 2 + 2
  const my = altoDe(c) / 2 + 3
  c.x = Math.min(100 - mx, Math.max(mx, Math.round((e.clientX - r.left) / r.width * 100)))
  c.y = Math.min(100 - my, Math.max(my, Math.round((e.clientY - r.top) / r.height * 100)))
}
const soltar = async () => {
  const c = arrastre && colocadas.value.find(x => x.mesa_id === arrastre!.id)
  arrastre = null
  if (c) fallo((await $supabase.from('perfil_mesa').update({ x: c.x, y: c.y }).eq('perfil_id', perfilId.value).eq('mesa_id', c.mesa_id)).error)
}

// Una barra con N asientos = N mesas de tipo «barra», colocadas en fila
const anadirBarra = async () => {
  const n = Math.min(20, Math.max(2, Number(asientos.value) || 0))
  const usados = mesas.value.filter(m => /^B\d+$/.test(m.numero)).map(m => Number(m.numero.slice(1)))
  const desde = (usados.length ? Math.max(...usados) : 0) + 1
  const nuevas = Array.from({ length: n }, (_, i) => ({ negocio_id: sesion.miembro?.negocio_id, numero: `B${desde + i}`, tipo: 'barra' }))
  const { data, error: e } = await $supabase.from('mesa').insert(nuevas).select('id')
  if (!fallo(e) || !data) return
  if (perfilId.value) {
    const paso = 80 / (n - 1)
    fallo((await $supabase.from('perfil_mesa').insert(data.map((m, i) => ({
      perfil_id: perfilId.value, mesa_id: m.id, x: Math.round(10 + paso * i), y: 88, ancho: 7, alto: 9, forma: 'redonda'
    })))).error)
  }
  await cargarPerfiles()
  await cargarPlano()
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <h1 class="text-2xl font-semibold">Mapa del salón</h1>
    <p class="opacity-70">Cada perfil es una distribución (invierno, verano, evento…). Solo uno está activo y es el que ve la sala.</p>
    <p v-if="error" class="text-red-600" role="alert">{{ error }}</p>

    <form class="flex gap-2" @submit.prevent="crearPerfil">
      <UInput v-model="nombreNuevo" size="xl" class="flex-1" placeholder="Nuevo perfil" />
      <UButton type="submit" size="xl">Crear</UButton>
    </form>

    <template v-if="perfiles.length">
      <div class="flex flex-wrap gap-2">
        <UButton
          v-for="p in perfiles" :key="p.id" size="lg" :variant="p.id === perfilId ? 'solid' : 'outline'"
          @click="perfilId = p.id"
        >{{ p.nombre }}{{ p.activo ? ' ✓' : '' }}</UButton>
      </div>
      <div class="flex flex-wrap gap-2">
        <UButton size="lg" variant="outline" :disabled="perfiles.find(p => p.id === perfilId)?.activo" @click="activar">Activar este perfil</UButton>
        <UButton size="lg" variant="outline" @click="duplicar">Duplicar</UButton>
        <UButton size="lg" variant="outline" color="error" @click="borrarPerfil">Borrar</UButton>
      </div>

      <div
        ref="lienzo" class="relative w-full aspect-[4/3] rounded-xl border border-default bg-elevated/30 overflow-hidden touch-none select-none"
        @pointermove="mover" @pointerup="soltar" @pointercancel="soltar"
      >
        <div
          v-for="c in colocadas" :key="c.mesa_id"
          class="absolute flex items-center justify-center text-sm font-semibold border-2 bg-default cursor-grab"
          :class="[c.forma === 'redonda' ? 'rounded-full' : 'rounded-lg', elegida === c.mesa_id ? 'border-amber-500 ring-2 ring-amber-400' : 'border-default']"
          :style="{ left: `${c.x - c.ancho / 2}%`, top: `${c.y - altoDe(c) / 2}%`, width: `${c.ancho}%`, height: `${altoDe(c)}%` }"
          @pointerdown="bajar($event, c.mesa_id)"
        >{{ nombreMesa(c.mesa_id) }}</div>
      </div>

      <div v-if="sel" class="kx-tarjeta border border-default rounded-xl p-3 flex flex-col gap-3">
        <strong>Mesa {{ nombreMesa(sel.mesa_id) }}</strong>
        <USelect
          :model-value="sel.forma" size="xl"
          :items="[{ label: 'Cuadrada', value: 'cuadrada' }, { label: 'Redonda', value: 'redonda' }, { label: 'Rectangular', value: 'rectangular' }]"
          @update:model-value="(v: string) => cambiar({ forma: v as Forma })"
        />
        <label class="flex items-center gap-3">Ancho
          <input type="range" min="4" max="40" :value="sel.ancho" class="flex-1" @change="(e: Event) => cambiar({ ancho: Number((e.target as HTMLInputElement).value) })">
        </label>
        <label class="flex items-center gap-3">Alto
          <input type="range" min="4" max="40" :value="sel.alto" class="flex-1" @change="(e: Event) => cambiar({ alto: Number((e.target as HTMLInputElement).value) })">
        </label>
        <UButton variant="outline" color="error" size="lg" @click="quitar">Quitar del plano</UButton>
      </div>

      <section v-if="libres.length" class="flex flex-col gap-2">
        <h2 class="font-medium">Sin colocar en este perfil</h2>
        <div class="flex flex-wrap gap-2">
          <UButton v-for="m in libres" :key="m.id" size="lg" variant="soft" @click="colocar(m)">+ {{ m.numero }}</UButton>
        </div>
      </section>

      <section class="flex flex-col gap-2">
        <h2 class="font-medium">Barra</h2>
        <p class="opacity-70">Crea una barra con varios asientos: cada asiento es una mesa que puede tener su propia cuenta.</p>
        <form class="flex gap-2" @submit.prevent="anadirBarra">
          <UInput v-model="asientos" size="xl" type="number" min="2" max="20" class="w-28" />
          <UButton type="submit" size="xl" variant="outline" class="flex-1">Añadir barra</UButton>
        </form>
      </section>
    </template>
  </div>
</template>
