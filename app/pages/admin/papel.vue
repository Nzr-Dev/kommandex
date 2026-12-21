<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'rol', roles: ['administrador', 'encargado'] })
useHead({ title: 'Comandas en papel · Kommandex' })

// Registrar después una comanda tomada en papel (por ejemplo, tras un corte de luz o de internet).
// Se guarda con su hora real, como ya servida: no va a Preparación y cuenta en las ventas.
interface Opcion { id: string, nombre: string, suplemento: number }
interface Grupo { id: string, nombre: string, obligatorio: boolean, modificador_opcion: Opcion[] }
interface Prod { id: string, nombre: string, precio: number, categoria_id: string | null, modificador_grupo: Grupo[] }
interface Item { clave: string, producto: Prod, cantidad: number, opciones: Opcion[] }

const { $supabase } = useNuxtApp()
const sesion = useSesionStore()
const mesas = ref<{ id: string, numero: string }[]>([])
const categorias = ref<{ id: string, nombre: string }[]>([])
const productos = ref<Prod[]>([])
const mesaId = ref('')
const categoria = ref('')
const carrito = ref<Item[]>([])
const eligiendo = ref<{ producto: Prod, elegidas: Record<string, string> } | null>(null)
const cerrarCuenta = ref(true)
const enviando = ref(false)
const error = ref('')
const hecho = ref('')
const clave = ref<string | null>(null)

// Valor para <input type="datetime-local"> en la hora local del dispositivo
const ahoraLocal = () => {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}
const hora = ref(ahoraLocal())

onMounted(async () => {
  const [m, c, p] = await Promise.all([
    $supabase.from('mesa').select('id, numero, tipo').order('numero'),
    $supabase.from('categoria').select('id, nombre').order('orden'),
    $supabase.from('producto').select('id, nombre, precio, categoria_id, modificador_grupo(id, nombre, obligatorio, modificador_opcion(id, nombre, suplemento))').eq('estado', 'disponible').order('orden')
  ])
  mesas.value = (m.data ?? []).filter(x => x.tipo === 'mesa').map(x => ({ id: x.id, numero: x.numero }))
  categorias.value = c.data ?? []
  productos.value = (p.data ?? []) as unknown as Prod[]
  categoria.value = categorias.value[0]?.id ?? ''
})

const visibles = computed(() => productos.value.filter(p => !categoria.value || p.categoria_id === categoria.value || !categorias.value.length))
const anadir = (p: Prod, ops: Opcion[] = []) => {
  const k = `${p.id}|${ops.map(o => o.id).sort().join(',')}`
  const ya = carrito.value.find(i => i.clave === k)
  if (ya) ya.cantidad++
  else carrito.value.push({ clave: k, producto: p, cantidad: 1, opciones: ops })
}
const tocar = (p: Prod) => {
  if (p.modificador_grupo.some(g => g.obligatorio)) eligiendo.value = { producto: p, elegidas: {} }
  else anadir(p)
}
const confirmarOpciones = () => {
  const e = eligiendo.value
  if (!e) return
  if (e.producto.modificador_grupo.some(g => g.obligatorio && !e.elegidas[g.id])) { error.value = 'Elige una opción en cada grupo obligatorio'; return }
  anadir(e.producto, e.producto.modificador_grupo.flatMap(g => g.modificador_opcion.filter(o => e.elegidas[g.id] === o.id)))
  eligiendo.value = null
  error.value = ''
}
const quitar = (i: Item) => { i.cantidad--; if (i.cantidad <= 0) carrito.value = carrito.value.filter(x => x !== i) }
const total = computed(() => carrito.value.reduce((s, i) => s + (Number(i.producto.precio) + i.opciones.reduce((a, o) => a + Number(o.suplemento), 0)) * i.cantidad, 0))
const euros = (n: number) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(n)

const registrar = async () => {
  error.value = hecho.value = ''
  if (!mesaId.value) { error.value = 'Elige la mesa'; return }
  if (!carrito.value.length) { error.value = 'Añade algún producto'; return }
  const cuando = new Date(hora.value)
  if (Number.isNaN(cuando.getTime()) || cuando.getTime() > Date.now() + 60_000) { error.value = 'La hora no puede ser futura'; return }
  enviando.value = true
  clave.value ||= crypto.randomUUID() // un reintento no duplica la comanda
  try {
    // Si la mesa ya tiene cuenta abierta, la comanda se añade a ella
    const { data: cm } = await $supabase.from('cuenta_mesa').select('cuenta_id').eq('mesa_id', mesaId.value).eq('abierta', true).maybeSingle()
    const r = await sesion.api<{ numero: number, repetida: boolean }>('/api/comandas/papel', {
      cuentaId: cm?.cuenta_id ?? undefined,
      mesaIds: cm?.cuenta_id ? undefined : [mesaId.value],
      claveUnica: clave.value,
      tomadaEn: cuando.toISOString(),
      cerrarCuenta: cerrarCuenta.value,
      lineas: carrito.value.map(i => ({ productoId: i.producto.id, cantidad: i.cantidad, pase: 1, opcionIds: i.opciones.map(o => o.id) }))
    })
    hecho.value = r.repetida ? 'Esa comanda ya estaba registrada.' : `Comanda registrada${cerrarCuenta.value ? ' y cuenta cerrada' : ''}.`
    carrito.value = []
    clave.value = null
    hora.value = ahoraLocal()
  } catch (e) {
    const err = e as { data?: { statusMessage?: string }, statusMessage?: string }
    error.value = `${err.data?.statusMessage ?? err.statusMessage ?? 'No se pudo registrar'}. Puedes reintentar: no se duplicará.`
  } finally { enviando.value = false }
}
</script>

<template>
  <section class="flex flex-col gap-5">
    <header>
      <h1 class="text-2xl font-semibold">Comandas en papel</h1>
      <p class="text-muted max-w-prose">
        Si tomaste notas a mano (por ejemplo, sin luz o sin internet), regístralas aquí con su hora real.
        Quedan en la cuenta como ya servidas, cuentan en las ventas y no van a Preparación.
      </p>
    </header>

    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <label class="flex flex-col gap-1">
        <span class="font-medium">Mesa</span>
        <USelect v-model="mesaId" size="xl" placeholder="Elige la mesa" :items="mesas.map(m => ({ label: `Mesa ${m.numero}`, value: m.id }))" />
      </label>
      <label class="flex flex-col gap-1">
        <span class="font-medium">Hora a la que se tomó</span>
        <UInput v-model="hora" type="datetime-local" size="xl" />
      </label>
    </div>

    <div class="flex flex-col gap-2">
      <div class="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Categorías">
        <UButton v-for="c in categorias" :key="c.id" size="lg" class="shrink-0" :variant="c.id === categoria ? 'solid' : 'outline'" color="neutral" @click="categoria = c.id">{{ c.nombre }}</UButton>
      </div>
      <ul class="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <li v-for="p in visibles" :key="p.id">
          <button type="button" class="w-full min-h-14 rounded-lg border border-default px-2 py-2 text-left active:bg-elevated" @click="tocar(p)">
            <span class="block font-medium leading-tight">{{ p.nombre }}</span>
            <span class="text-sm opacity-70">{{ euros(Number(p.precio)) }}</span>
          </button>
        </li>
      </ul>
    </div>

    <div v-if="eligiendo" class="rounded-lg border border-default p-3 flex flex-col gap-3" role="dialog" aria-label="Opciones del producto">
      <strong>{{ eligiendo.producto.nombre }}</strong>
      <div v-for="g in eligiendo.producto.modificador_grupo" :key="g.id" class="flex flex-col gap-1">
        <span class="text-sm">{{ g.nombre }}<template v-if="g.obligatorio"> (obligatorio)</template></span>
        <div class="flex flex-wrap gap-2">
          <UButton
            v-for="o in g.modificador_opcion" :key="o.id" size="lg" :variant="eligiendo.elegidas[g.id] === o.id ? 'solid' : 'outline'" color="neutral"
            @click="eligiendo.elegidas[g.id] = o.id"
          >{{ o.nombre }}</UButton>
        </div>
      </div>
      <div class="flex gap-2">
        <UButton size="lg" @click="confirmarOpciones">Añadir</UButton>
        <UButton size="lg" variant="ghost" color="neutral" @click="eligiendo = null">Cancelar</UButton>
      </div>
    </div>

    <div v-if="carrito.length" class="rounded-lg border border-default p-3 flex flex-col gap-2">
      <h2 class="font-medium">Lo que se pidió</h2>
      <ul class="flex flex-col gap-1">
        <li v-for="i in carrito" :key="i.clave" class="flex items-center gap-2">
          <span class="font-bold tabular-nums w-8 text-right">{{ i.cantidad }}</span>
          <span class="flex-1">{{ i.producto.nombre }}<template v-if="i.opciones.length"> ({{ i.opciones.map(o => o.nombre).join(', ') }})</template></span>
          <UButton variant="ghost" color="neutral" icon="i-lucide-minus" :aria-label="`Quitar uno: ${i.producto.nombre}`" @click="quitar(i)" />
          <UButton variant="ghost" color="neutral" icon="i-lucide-plus" :aria-label="`Añadir uno: ${i.producto.nombre}`" @click="i.cantidad++" />
        </li>
      </ul>
      <p class="text-right font-semibold">Total {{ euros(total) }}</p>
    </div>

    <USwitch v-model="cerrarCuenta" size="xl" label="Cerrar la cuenta al registrar (ya se cobró)" />
    <UButton size="xl" block :loading="enviando" @click="registrar">Registrar comanda</UButton>
    <p v-if="error" class="text-red-600" role="alert">{{ error }}</p>
    <p v-if="hecho" role="status" class="rounded-lg border border-default p-2">{{ hecho }}</p>
  </section>
</template>
