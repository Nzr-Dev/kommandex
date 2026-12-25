<script setup lang="ts">
import { faseTiempo } from '~~/shared/tiempos'
import { hayRepetidas } from '~~/shared/cola'

definePageMeta({ layout: 'sala', middleware: 'rol', roles: ['camarero', 'encargado', 'administrador'] })

interface Opcion { id: string, nombre: string, suplemento: number }
interface Grupo { id: string, nombre: string, obligatorio: boolean, modificador_opcion: Opcion[] }
interface Prod {
  id: string, nombre: string, precio: number, imagen: string | null, categoria_id: string | null
  estado: 'disponible' | 'agotado' | 'oculto', modificador_grupo: Grupo[]
}
interface Item { clave: string, producto: Prod, cantidad: number, nota: string, pase: number, opciones: Opcion[], alergia: boolean, alergiaTexto: string }
interface Nota { id: string, texto: string, categorias: string[], productos: string[] }
interface Linea { id: string, producto_id: string | null, autor_id: string | null, nombre: string, precio: number, cantidad: number, nota: string | null, pase: number, estado: string, urgente: boolean, alergia: boolean, alergia_texto: string | null, creada_en: string, liberada_en: string | null, producto: { tiempo_prep_min: number | null } | null, area: { nombre: string, cronometro: boolean, umbral_min: number | null } | null }
interface Comanda { id: string, numero: number, enviada_en: string, linea: Linea[] }

const route = useRoute()
const { $supabase } = useNuxtApp()
const sesion = useSesionStore()
const cola = useColaEnvios()
const ahora = useAhora()
const aviso = ref('')
const mesaId = route.params.id as string
// Mesas que se juntan con esta al abrir la cuenta (?con=id1,id2)
const con = computed(() => String(route.query.con ?? '').split(',').filter(x => /^[0-9a-f-]{36}$/.test(x)))

const mesa = ref<{ numero: string } | null>(null)
const cuentaId = ref<string | null>(null)
const comandas = ref<Comanda[]>([])
const categorias = ref<{ id: string, nombre: string }[]>([])
const productos = ref<Prod[]>([])
const notas = ref<Nota[]>([])
const urgente = ref(false)
const pestana = ref<'carta' | 'pedido' | 'cuenta'>('carta')
const categoria = ref<string>('')
const carrito = ref<Item[]>([])
const eligiendo = ref<{ producto: Prod, elegidas: Record<string, string[]> } | null>(null)
const etiqueta = ref('')
const comensales = ref('')
const enviando = ref(false)
const error = ref('')
const claveEnvio = ref<string | null>(null)
const anulando = ref<{ id: string, motivo: string } | null>(null)
const preCuenta = ref(false)
const nivel = ref<'total' | 'compartido' | 'ninguno'>('total')
const creadaPor = ref<string | null>(null)
const libres = ref<{ id: string, numero: string }[]>([])
const mesasCuenta = ref<{ id: string, numero: string }[]>([])
const destino = ref('')

const cargarCarta = async () => {
  const [c, p, n, cartas] = await Promise.all([
    $supabase.from('categoria').select('id, nombre').order('orden'),
    $supabase.from('producto').select('id, nombre, precio, imagen, categoria_id, estado, modificador_grupo(id, nombre, obligatorio, modificador_opcion(id, nombre, suplemento))').neq('estado', 'oculto').order('orden'),
    $supabase.from('nota_rapida').select('id, texto, nota_rapida_categoria(categoria_id), nota_rapida_producto(producto_id)').order('texto'),
    $supabase.from('carta').select('id, carta_producto(producto_id)').eq('activa', true)
  ])
  categorias.value = c.data ?? []
  notas.value = ((n.data ?? []) as unknown as { id: string, texto: string, nota_rapida_categoria: { categoria_id: string }[], nota_rapida_producto: { producto_id: string }[] }[])
    .map(x => ({ id: x.id, texto: x.texto, categorias: x.nota_rapida_categoria.map(c => c.categoria_id), productos: x.nota_rapida_producto.map(p => p.producto_id) }))
  let lista = (p.data ?? []) as unknown as Prod[]
  const permitidos = new Set((cartas.data ?? []).flatMap(x => (x.carta_producto as { producto_id: string }[]).map(y => y.producto_id)))
  if (cartas.data?.length) lista = lista.filter(x => permitidos.has(x.id))
  productos.value = lista
  categoria.value ||= categorias.value[0]?.id ?? ''
}

const cargarMesa = async () => {
  const { data: m } = await $supabase.from('mesa').select('numero').eq('id', mesaId).maybeSingle()
  mesa.value = m
  const { data: cm } = await $supabase.from('cuenta_mesa').select('cuenta_id').eq('mesa_id', mesaId).eq('abierta', true).maybeSingle()
  cuentaId.value = cm?.cuenta_id ?? null

  // Mesas libres (para juntar o mover) y nivel de acceso según el modo de mesas
  const { data: todas } = await $supabase.from('mesa').select('id, numero, cuenta_mesa(abierta)').order('numero')
  libres.value = (todas ?? []).filter(x => x.id !== mesaId && !(x.cuenta_mesa as { abierta: boolean }[]).some(c => c.abierta)).map(x => ({ id: x.id, numero: x.numero }))
  if (!cuentaId.value) {
    const { data: n } = await $supabase.rpc('mi_nivel_mesa', { p_mesa: mesaId })
    nivel.value = (n as typeof nivel.value) ?? 'total'
    comandas.value = []
    mesasCuenta.value = []
    return
  }
  const [{ data: n }, { data: cu }, { data: mc }] = await Promise.all([
    $supabase.rpc('mis_niveles_cuentas', { p_cuentas: [cuentaId.value] }),
    $supabase.from('cuenta').select('creada_por').eq('id', cuentaId.value).maybeSingle(),
    $supabase.from('cuenta_mesa').select('mesa(id, numero)').eq('cuenta_id', cuentaId.value).eq('abierta', true)
  ])
  nivel.value = ((n as { nivel: string }[] | null)?.[0]?.nivel as typeof nivel.value) ?? 'total'
  creadaPor.value = cu?.creada_por ?? null
  mesasCuenta.value = (mc ?? []).map(x => x.mesa as unknown as { id: string, numero: string }).filter(Boolean)
  const { data } = await $supabase.from('comanda')
    .select('id, numero, enviada_en, linea(id, producto_id, autor_id, nombre, precio, cantidad, nota, pase, estado, urgente, alergia, alergia_texto, creada_en, liberada_en, producto(tiempo_prep_min), area(nombre, cronometro, umbral_min))')
    .eq('cuenta_id', cuentaId.value).order('numero')
  comandas.value = (data ?? []) as unknown as Comanda[]
}

onMounted(async () => { await Promise.all([cargarCarta(), cargarMesa()]) })
const { estado } = useTiempoReal(cargarMesa)

const visibles = computed(() => productos.value.filter(p => !categoria.value || p.categoria_id === categoria.value || !categorias.value.length))
const claveItem = (p: Prod, ops: Opcion[], nota: string, pase: number) => `${p.id}|${ops.map(o => o.id).sort().join(',')}|${nota}|${pase}`

const anadir = (p: Prod, ops: Opcion[] = []) => {
  const clave = claveItem(p, ops, '', 1)
  const ya = carrito.value.find(i => i.clave === clave)
  if (ya) ya.cantidad++
  else carrito.value.push({ clave, producto: p, cantidad: 1, nota: '', pase: 1, opciones: ops, alergia: false, alergiaTexto: '' })
}
const { vibrar } = useVibracion()
// Producto recién pulsado: se resalta un momento para que se vea que el toque ha contado
const ultimo = ref<string | null>(null)
const unidadesDe = (p: Prod) => carrito.value.filter(i => i.producto.id === p.id).reduce((n, i) => n + i.cantidad, 0)
const titulo = computed(() => {
  const nums = cuentaId.value && mesasCuenta.value.length
    ? mesasCuenta.value.map(m => m.numero)
    : [mesa.value?.numero, ...(cuentaId.value ? [] : con.value.map(id => libres.value.find(l => l.id === id)?.numero))].filter(Boolean) as string[]
  return `${nums.length > 1 ? 'Mesas' : 'Mesa'} ${nums.join(' + ')}`
})
const tocar = (p: Prod) => {
  if (p.estado === 'agotado') return
  vibrar(25)
  ultimo.value = p.id
  setTimeout(() => { if (ultimo.value === p.id) ultimo.value = null }, 600)
  if (p.modificador_grupo.length) eligiendo.value = { producto: p, elegidas: {} }
  else anadir(p)
}
const confirmarOpciones = () => {
  const e = eligiendo.value
  if (!e) return
  const faltan = e.producto.modificador_grupo.some(g => g.obligatorio && !e.elegidas[g.id]?.length)
  if (faltan) { error.value = 'Elige una opción en los grupos obligatorios'; return }
  const ops = e.producto.modificador_grupo.flatMap(g => g.modificador_opcion.filter(o => e.elegidas[g.id]?.includes(o.id)))
  anadir(e.producto, ops)
  eligiendo.value = null
  error.value = ''
}
const elegir = (g: Grupo, o: Opcion) => {
  const e = eligiendo.value
  if (e) e.elegidas[g.id] = [o.id] // una opción por grupo
}
const precioItem = (i: Item) => (Number(i.producto.precio) + i.opciones.reduce((s, o) => s + Number(o.suplemento), 0)) * i.cantidad
const totalPedido = computed(() => carrito.value.reduce((s, i) => s + precioItem(i), 0))
const unidades = computed(() => carrito.value.reduce((s, i) => s + i.cantidad, 0))
const quitar = (i: Item) => { i.cantidad--; if (i.cantidad <= 0) carrito.value = carrito.value.filter(x => x !== i) }
const notaRapida = (i: Item, t: string) => { i.nota = i.nota ? `${i.nota}, ${t}` : t }
// Notas rápidas de un producto: las generales más las de su categoría o de él mismo
const notasDe = (p: Prod) => notas.value.filter(n =>
  (!n.categorias.length && !n.productos.length) || n.productos.includes(p.id) || (!!p.categoria_id && n.categorias.includes(p.categoria_id)))
const alergiaActiva = computed(() => sesion.negocio?.alergia_activa !== false)
const alternarAlergia = (i: Item) => { i.alergia = !i.alergia; if (!i.alergia) i.alergiaTexto = ''; vibrar(25) }
const alergiaATodo = () => {
  const todas = carrito.value.every(i => i.alergia)
  for (const i of carrito.value) { i.alergia = !todas; if (todas) i.alergiaTexto = '' }
  vibrar(40)
}

// Aviso de comanda repetida: mismo producto y cantidad en esta mesa hace poco (p. ej. ya pedido en papel o por otro camarero)
const repetidos = ref<string[]>([])
const comprobarRepetidas = () => {
  const existentes = comandas.value.flatMap(c => c.linea
    .filter(l => l.estado !== 'anulada' && l.producto_id)
    .map(l => ({ productoId: l.producto_id as string, cantidad: l.cantidad, creada: new Date(c.enviada_en).getTime() })))
  const ids = hayRepetidas(carrito.value.map(i => ({ productoId: i.producto.id, cantidad: i.cantidad })), existentes, Date.now())
  return [...new Set(ids)].map(id => productos.value.find(p => p.id === id)?.nombre ?? '').filter(Boolean)
}
const enviar = () => {
  if (!carrito.value.length || enviando.value) return
  repetidos.value = comprobarRepetidas()
  if (!repetidos.value.length) void lanzarEnvio()
}
const lanzarEnvio = async () => {
  if (!carrito.value.length || enviando.value) return
  repetidos.value = []
  enviando.value = true
  error.value = ''
  claveEnvio.value ||= crypto.randomUUID() // el reintento reutiliza la clave: no duplica la comanda
  const cuerpo = {
    cuentaId: cuentaId.value ?? undefined,
    mesaIds: cuentaId.value ? undefined : [mesaId, ...con.value],
    etiqueta: !cuentaId.value && etiqueta.value ? etiqueta.value : undefined,
    comensales: !cuentaId.value && comensales.value ? Number(comensales.value) : undefined,
    claveUnica: claveEnvio.value,
    lineas: carrito.value.map(i => ({
      productoId: i.producto.id, cantidad: i.cantidad, nota: i.nota || undefined, pase: i.pase, opcionIds: i.opciones.map(o => o.id),
      urgente: urgente.value, alergia: i.alergia, alergiaTexto: i.alergia && i.alergiaTexto.trim() ? i.alergiaTexto.trim() : undefined
    }))
  }
  let enviado = false
  const terminar = async () => {
    claveEnvio.value = null
    carrito.value = []
    urgente.value = false
    pestana.value = 'cuenta'
    await cargarMesa()
  }
  try {
    if (!navigator.onLine) throw new Error('sin conexión')
    await sesion.api('/api/comandas/enviar', cuerpo)
    enviado = true
  } catch (e) {
    if (esErrorDeRed(e)) {
      // Sin red: se guarda en el dispositivo y se envía sola al volver la conexión
      cola.encolar(mesa.value?.numero ?? '', cuerpo, carrito.value.map(i => `${i.cantidad}× ${i.producto.nombre}`).join(', '))
      aviso.value = 'Sin conexión: la comanda está guardada y se enviará sola al volver la red.'
      claveEnvio.value = null
      carrito.value = []
      pestana.value = 'cuenta'
    } else {
      error.value = `${(e as { statusMessage?: string }).statusMessage ?? 'No se pudo enviar'}. Puedes reintentar: no se duplicará.`
    }
  } finally { enviando.value = false }
  if (enviado) await terminar()
}

const cambiar = async (lineaId: string, est: string, motivo?: string) => {
  error.value = ''
  try {
    await sesion.api('/api/lineas/estado', { lineaId, estado: est, motivo })
    anulando.value = null
  } catch (e) { error.value = (e as { statusMessage?: string }).statusMessage ?? 'No se pudo cambiar' }
  await cargarMesa()
}
const comandaUrgente = (c: Comanda) => c.linea.some(l => l.urgente && ['pendiente', 'en_preparacion', 'retenida'].includes(l.estado))
const alternarUrgente = async (c: Comanda) => {
  const ids = c.linea.filter(l => ['pendiente', 'en_preparacion', 'retenida'].includes(l.estado) && puedoTocar(l)).map(l => l.id)
  if (!ids.length) return
  error.value = ''
  try { await sesion.api('/api/lineas/urgente', { lineaIds: ids, urgente: !comandaUrgente(c) }); vibrar(40) }
  catch (e) { error.value = (e as { statusMessage?: string }).statusMessage ?? 'No se pudo marcar' }
  await cargarMesa()
}
const marchar = async (ids: string[]) => { await Promise.all(ids.map(id => cambiar(id, 'pendiente'))) }
const cerrar = async () => {
  if (!cuentaId.value || !window.confirm('¿Cerrar la cuenta de esta mesa?')) return
  try {
    await sesion.api('/api/cuentas/cerrar', { cuentaId: cuentaId.value })
    await navigateTo('/sala')
  } catch (e) { error.value = (e as { statusMessage?: string }).statusMessage ?? 'No se pudo cerrar' }
}

// «Compartido»: solo se modifica lo propio. «Asignado» y «abierto» dan acceso total a las mesas que ves.
const puedoTocar = (l: Linea) => nivel.value === 'total' || (nivel.value === 'compartido' && l.autor_id === sesion.miembro?.id)
const puedoCerrar = computed(() => nivel.value === 'total' || (nivel.value === 'compartido' && creadaPor.value === sesion.miembro?.id))
const mesasAccion = async (accion: 'juntar' | 'separar' | 'mover', mesa: string, dest?: string) => {
  error.value = ''
  try {
    await sesion.api('/api/cuentas/mesas', { cuentaId: cuentaId.value, accion, mesaId: mesa, destinoId: dest })
    destino.value = ''
    if (accion === 'mover' && dest) await navigateTo(`/sala/mesa/${dest}`)
  } catch (e) { error.value = (e as { statusMessage?: string }).statusMessage ?? 'No se pudo cambiar la mesa' }
  await cargarMesa()
}
const lineasVivas = computed(() => comandas.value.flatMap(c => c.linea).filter(l => l.estado !== 'anulada'))
const totalCuenta = computed(() => lineasVivas.value.reduce((s, l) => s + Number(l.precio) * l.cantidad, 0))
// Color de la línea en la cuenta: amarillo en preparación (rojo si va tarde), verde cuando está lista o servida
const claseEstado = (l: Linea) => {
  if (l.estado === 'lista' || l.estado === 'servida') return 'bg-green-600 text-white'
  if (l.estado === 'anulada') return 'bg-slate-300 text-slate-800'
  if (l.estado === 'retenida') return 'bg-slate-200 text-slate-900 dark:bg-slate-600 dark:text-white'
  const tarde = !!l.area?.cronometro && faseTiempo(minutosDesde(l.liberada_en ?? l.creada_en, ahora.value), l.producto?.tiempo_prep_min ?? l.area.umbral_min) === 'rojo'
  return tarde ? 'bg-red-600 text-white' : 'bg-amber-300 text-amber-950'
}
const etiquetaEstado: Record<string, string> = {
  pendiente: 'En preparación', retenida: 'Retenida', en_preparacion: 'En preparación', lista: 'Lista', servida: 'Servida', anulada: 'Anulada'
}
const euros = (n: number) => `${n.toFixed(2)} €`
const retenidasPorPase = (c: Comanda) => {
  const m = new Map<number, string[]>()
  for (const l of c.linea.filter(x => x.estado === 'retenida' && puedoTocar(x))) m.set(l.pase, [...(m.get(l.pase) ?? []), l.id])
  return [...m.entries()]
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <h2 class="text-2xl font-semibold">{{ titulo }}</h2>
    <p v-if="estado === 'caido'" class="rounded-lg bg-amber-100 text-amber-900 p-2 text-center" role="status">Sin conexión. Reconectando…</p>
    <p v-if="error" class="text-red-600" role="alert">{{ error }}</p>
    <p v-if="aviso" role="status" class="rounded-lg border border-amber-500 p-2">{{ aviso }}</p>

    <div class="grid grid-cols-3 gap-2">
      <UButton size="xl" :variant="pestana === 'carta' ? 'solid' : 'outline'" block @click="pestana = 'carta'">Carta</UButton>
      <UButton size="xl" :variant="pestana === 'pedido' ? 'solid' : 'outline'" block @click="pestana = 'pedido'">Pedido{{ unidades ? ` (${unidades})` : '' }}</UButton>
      <UButton size="xl" :variant="pestana === 'cuenta' ? 'solid' : 'outline'" block @click="pestana = 'cuenta'">Cuenta</UButton>
    </div>

    <!-- CARTA -->
    <section v-if="pestana === 'carta'" class="flex flex-col gap-3">
      <div class="flex gap-2 overflow-x-auto pb-3 [scrollbar-width:none]">
        <UButton v-for="c in categorias" :key="c.id" size="lg" :variant="categoria === c.id ? 'solid' : 'soft'" class="shrink-0" @click="categoria = c.id">{{ c.nombre }}</UButton>
      </div>
      <div class="grid grid-cols-2 gap-3 px-2 pt-2">
        <button
          v-for="p in visibles" :key="p.id" type="button"
          class="relative min-h-20 rounded-xl border-2 p-2 text-left flex flex-col gap-1 disabled:opacity-40 transition-transform active:scale-95"
          :class="[ultimo === p.id ? 'ring-4 ring-sky-400 border-sky-500 scale-105 kx-tarjeta' : unidadesDe(p) ? 'border-navy-600 bg-navy-50 text-navy-950 dark:bg-navy-800 dark:text-white dark:border-navy-300' : 'border-default kx-tarjeta']"
          :disabled="p.estado === 'agotado'" @click="tocar(p)"
        >
          <img v-if="p.imagen" :src="p.imagen" alt="" class="h-20 w-full rounded-lg object-cover" loading="lazy">
          <span class="font-medium leading-tight">{{ p.nombre }}</span>
          <span class="text-sm opacity-70">{{ p.estado === 'agotado' ? 'Agotado' : euros(Number(p.precio)) }}</span>
          <span v-if="unidadesDe(p)" class="absolute -top-2 -right-2 min-w-7 h-7 px-1 rounded-full bg-navy-900 text-white text-sm font-bold flex items-center justify-center" aria-label="Unidades en el pedido">×{{ unidadesDe(p) }}</span>
        </button>
      </div>
      <p v-if="!visibles.length" class="opacity-70 text-center">No hay productos en esta categoría.</p>
    </section>

    <!-- PEDIDO -->
    <section v-if="pestana === 'pedido'" class="flex flex-col gap-3">
      <p v-if="!carrito.length" class="opacity-70 text-center">Aún no has añadido nada. Ve a la carta.</p>
      <div v-for="i in carrito" :key="i.clave + i.pase" class="kx-tarjeta border border-default rounded-xl p-3 flex flex-col gap-2">
        <div class="flex items-center gap-2">
          <div class="flex-1">
            <strong>{{ i.producto.nombre }}</strong>
            <div v-if="i.opciones.length" class="text-sm opacity-70">{{ i.opciones.map(o => o.nombre).join(', ') }}</div>
          </div>
          <span>{{ euros(precioItem(i)) }}</span>
        </div>
        <div class="flex items-center gap-2">
          <UButton size="xl" variant="outline" aria-label="Quitar uno" @click="quitar(i)">−</UButton>
          <span class="w-8 text-center text-xl font-semibold">{{ i.cantidad }}</span>
          <UButton size="xl" variant="outline" aria-label="Añadir otra" @click="i.cantidad++">+1 otra</UButton>
          <USelect
            v-model="i.pase" size="xl" class="ml-auto"
            :items="[{ label: 'Pase 1', value: 1 }, { label: 'Pase 2 (retenido)', value: 2 }, { label: 'Pase 3 (retenido)', value: 3 }]"
          />
        </div>
        <UInput v-model="i.nota" size="lg" placeholder="Nota (sin sal, para llevar…)" />
        <div v-if="alergiaActiva || notasDe(i.producto).length" class="flex gap-2 overflow-x-auto pt-1 pb-4 [scrollbar-width:none]">
          <button
            v-if="alergiaActiva" type="button"
            class="shrink-0 inline-flex items-center gap-1 rounded-lg border-2 px-3 py-1.5 text-sm font-bold"
            :class="i.alergia ? 'border-red-600 bg-red-600 text-white' : 'border-red-600 text-red-700 dark:text-red-300'"
            :aria-pressed="i.alergia" @click="alternarAlergia(i)"
          ><UIcon name="i-lucide-triangle-alert" class="size-5" :class="i.alergia ? '' : 'text-amber-500'" />Alergia</button>
          <UButton v-for="n in notasDe(i.producto)" :key="n.id" size="sm" variant="soft" class="shrink-0" @click="notaRapida(i, n.texto)">{{ n.texto }}</UButton>
        </div>
        <UInput
          v-if="i.alergia" v-model="i.alergiaTexto" size="lg" maxlength="120" color="error"
          placeholder="¿A qué? (opcional: se avisa igualmente)" icon="i-lucide-triangle-alert"
        />
      </div>

      <div v-if="!cuentaId && carrito.length" class="grid grid-cols-2 gap-2">
        <UInput v-model="etiqueta" size="xl" placeholder="Etiqueta (opcional)" />
        <UInput v-model="comensales" size="xl" type="number" min="1" placeholder="Personas" />
      </div>
      <div v-if="carrito.length" class="grid grid-cols-2 gap-2">
        <UButton
          size="xl" block :variant="carrito.every(i => i.alergia) ? 'solid' : 'outline'" color="error" icon="i-lucide-triangle-alert"
          :class="alergiaActiva ? '' : 'hidden'" @click="alergiaATodo"
        >Alergia en toda la comanda</UButton>
        <UButton size="xl" block :variant="urgente ? 'solid' : 'outline'" color="error" icon="i-lucide-flame" :aria-pressed="urgente" @click="urgente = !urgente; vibrar(25)">
          {{ urgente ? 'Urgente ✓' : 'Marcar urgente' }}
        </UButton>
      </div>
      <div v-if="repetidos.length" class="rounded-lg border border-amber-500 bg-amber-500/10 p-3 flex flex-col gap-2" role="alert">
        <p><strong>¿Repetido?</strong> Esta mesa ya pidió hace poco lo mismo: {{ repetidos.join(', ') }}.</p>
        <div class="flex gap-2">
          <UButton size="lg" color="neutral" variant="outline" class="flex-1" @click="repetidos = []">Revisar</UButton>
          <UButton size="lg" class="flex-1" @click="lanzarEnvio">Enviar igualmente</UButton>
        </div>
      </div>
      <UButton v-else-if="carrito.length" size="xl" block :loading="enviando" @click="enviar">Enviar · {{ euros(totalPedido) }}</UButton>
    </section>

    <!-- CUENTA -->
    <section v-if="pestana === 'cuenta'" class="flex flex-col gap-4">
      <p v-if="!cuentaId" class="opacity-70 text-center">Esta mesa no tiene cuenta abierta.</p>
      <div v-for="c in comandas" :key="c.id" class="kx-tarjeta border border-default rounded-xl p-3 flex flex-col gap-2">
        <div class="flex justify-between opacity-70 text-sm">
          <span class="flex items-center gap-2">Comanda {{ c.numero }}
            <span v-if="comandaUrgente(c)" class="inline-flex items-center gap-1 rounded bg-red-600 text-white text-xs font-bold px-1.5 py-0.5"><UIcon name="i-lucide-flame" class="size-3" />URGENTE</span>
          </span>
          <span>{{ new Date(c.enviada_en).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) }}</span>
        </div>
        <div v-for="l in c.linea" :key="l.id" class="flex flex-col gap-1" :class="l.estado === 'anulada' ? 'opacity-50 line-through' : ''">
          <div class="flex items-center gap-2">
            <span class="flex-1">{{ l.cantidad }} × {{ l.nombre }}<em v-if="l.nota" class="opacity-70"> · {{ l.nota }}</em>
              <span v-if="l.alergia" class="ml-1 inline-flex items-center gap-1 rounded border border-red-600 px-1 text-xs font-bold text-red-700 dark:text-red-300 no-underline"><UIcon name="i-lucide-triangle-alert" class="size-3 text-amber-500" />Alergia<template v-if="l.alergia_texto">: {{ l.alergia_texto }}</template></span></span>
            <span class="text-sm font-semibold px-2 py-0.5 rounded-full" :class="claseEstado(l)">{{ etiquetaEstado[l.estado] }}</span>
          </div>
          <div class="flex gap-2">
            <UButton v-if="l.estado === 'lista' && puedoTocar(l)" size="lg" color="success" @click="cambiar(l.id, 'servida')">Servido</UButton>
            <UButton v-if="l.estado !== 'anulada' && puedoTocar(l)" size="lg" variant="ghost" color="error" @click="anulando = { id: l.id, motivo: '' }">Anular</UButton>
          </div>
          <form v-if="anulando?.id === l.id" class="flex gap-2" @submit.prevent="cambiar(l.id, 'anulada', anulando.motivo)">
            <UInput v-model="anulando.motivo" class="flex-1" size="lg" placeholder="Motivo (obligatorio)" />
            <UButton type="submit" size="lg" color="error">Confirmar</UButton>
          </form>
        </div>
        <UButton
          v-if="c.linea.some(l => ['pendiente', 'en_preparacion', 'retenida'].includes(l.estado) && puedoTocar(l))"
          size="lg" variant="outline" color="error" icon="i-lucide-flame" @click="alternarUrgente(c)"
        >{{ comandaUrgente(c) ? 'Quitar urgente' : 'Marcar urgente' }}</UButton>
        <UButton v-for="[pase, ids] in retenidasPorPase(c)" :key="pase" size="xl" color="warning" block @click="marchar(ids)">Marchar pase {{ pase }}</UButton>
      </div>

      <div v-if="cuentaId" class="flex flex-col gap-2">
        <div class="flex justify-between text-xl font-semibold"><span>Total</span><span>{{ euros(totalCuenta) }}</span></div>
        <UButton size="xl" variant="outline" block @click="preCuenta = !preCuenta">{{ preCuenta ? 'Ocultar pre-cuenta' : 'Pre-cuenta' }}</UButton>
        <div v-if="preCuenta" class="border border-dashed border-default rounded-xl p-4 flex flex-col gap-1">
          <strong>Mesa {{ mesa?.numero }}</strong>
          <div v-for="l in lineasVivas" :key="l.id" class="flex justify-between"><span>{{ l.cantidad }} × {{ l.nombre }}</span><span>{{ euros(Number(l.precio) * l.cantidad) }}</span></div>
          <div class="flex justify-between font-semibold border-t border-default pt-1"><span>Total (IVA incluido)</span><span>{{ euros(totalCuenta) }}</span></div>
          <p class="text-center text-sm opacity-70 pt-2">No válido como factura</p>
        </div>
        <div v-if="puedoCerrar" class="flex flex-col gap-2 kx-tarjeta border border-default rounded-xl p-3">
          <p class="font-medium">Mesas de la cuenta: {{ mesasCuenta.map(m => m.numero).join(' + ') }}</p>
          <div v-if="libres.length" class="flex gap-2">
            <USelect v-model="destino" class="flex-1" size="xl" placeholder="Mesa libre" :items="libres.map(m => ({ label: `Mesa ${m.numero}`, value: m.id }))" />
            <UButton size="xl" variant="outline" :disabled="!destino" @click="mesasAccion('juntar', destino)">Juntar</UButton>
            <UButton size="xl" variant="outline" :disabled="!destino" @click="mesasAccion('mover', mesaId, destino)">Mover</UButton>
          </div>
          <div v-if="mesasCuenta.length > 1" class="flex flex-wrap gap-2">
            <UButton v-for="m in mesasCuenta" :key="m.id" size="lg" variant="soft" color="warning" @click="mesasAccion('separar', m.id)">Separar mesa {{ m.numero }}</UButton>
          </div>
        </div>
        <UButton v-if="puedoCerrar" size="xl" color="neutral" block @click="cerrar">Cerrar cuenta</UButton>
        <p v-else class="text-center opacity-70">En este modo solo cierras tus propias cuentas.</p>
      </div>
    </section>

    <!-- Elegir modificadores -->
    <div v-if="eligiendo" class="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-2" @click.self="eligiendo = null">
      <div class="bg-default rounded-2xl w-full max-w-md p-4 flex flex-col gap-4 max-h-[90dvh] overflow-y-auto">
        <h3 class="text-xl font-semibold">{{ eligiendo.producto.nombre }}</h3>
        <div v-for="g in eligiendo.producto.modificador_grupo" :key="g.id" class="flex flex-col gap-2">
          <p class="font-medium">{{ g.nombre }}<span v-if="g.obligatorio" class="text-red-600"> *</span></p>
          <div class="flex flex-wrap gap-2">
            <UButton
              v-for="o in g.modificador_opcion" :key="o.id" size="xl"
              :variant="eligiendo.elegidas[g.id]?.includes(o.id) ? 'solid' : 'outline'" @click="elegir(g, o)"
            >{{ o.nombre }}<span v-if="Number(o.suplemento)"> +{{ Number(o.suplemento).toFixed(2) }} €</span></UButton>
          </div>
        </div>
        <p v-if="error" class="text-red-600" role="alert">{{ error }}</p>
        <div class="grid grid-cols-2 gap-2">
          <UButton size="xl" variant="outline" block @click="eligiendo = null">Cancelar</UButton>
          <UButton size="xl" block @click="confirmarOpciones">Añadir</UButton>
        </div>
      </div>
    </div>
  </div>
</template>
