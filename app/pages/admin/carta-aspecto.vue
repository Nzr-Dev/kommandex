<script setup lang="ts">
import { MODOS_ALERGENOS, type ModoAlergenos } from '~~/shared/alergenos'
import { ASPECTO_POR_DEFECTO, FUENTES, PALETAS, aspectoSeguro, contraste, type AspectoCarta, type CartaPublica, type Fuente } from '~~/shared/cartaAspecto'

definePageMeta({ layout: 'admin', middleware: 'rol', roles: ['administrador'] })
useHead({ title: 'Aspecto de la carta · Kommandex' })

const { $supabase } = useNuxtApp()
const sesion = useSesionStore()

const nombre = ref('')
const modo = ref<ModoAlergenos>('bolitas_texto')
const publicado = ref<AspectoCarta>({ ...ASPECTO_POR_DEFECTO })
const anterior = ref<AspectoCarta | null>(null)
const hayBorrador = ref(false)
const edit = ref<AspectoCarta>({ ...ASPECTO_POR_DEFECTO })
const categorias = ref<CartaPublica['categorias']>([])
const mensaje = ref('')
const error = ref('')
const trabajando = ref(false)

onMounted(async () => {
  const [n, c, p] = await Promise.all([
    $supabase.from('negocio').select('nombre, alergenos_modo, carta_aspecto, carta_borrador, carta_aspecto_anterior').maybeSingle(),
    $supabase.from('categoria').select('id, nombre').order('orden'),
    $supabase.from('producto').select('id, nombre, precio, imagen, estado, categoria_id, alergenos, alergenos_revisado, modificador_grupo(nombre, modificador_opcion(nombre, suplemento))').neq('estado', 'oculto').order('orden')
  ])
  if (n.data) {
    nombre.value = n.data.nombre
    modo.value = (['bolitas', 'bolitas_texto', 'texto'].includes(n.data.alergenos_modo) ? n.data.alergenos_modo : 'bolitas_texto') as ModoAlergenos
    publicado.value = aspectoSeguro(n.data.carta_aspecto)
    anterior.value = n.data.carta_aspecto_anterior ? aspectoSeguro(n.data.carta_aspecto_anterior) : null
    hayBorrador.value = !!n.data.carta_borrador
    edit.value = n.data.carta_borrador ? aspectoSeguro(n.data.carta_borrador) : { ...publicado.value }
  }
  type Fila = { id: string, nombre: string, precio: number, imagen: string | null, estado: string, categoria_id: string | null, alergenos: string[] | null, alergenos_revisado: boolean, modificador_grupo: { nombre: string, modificador_opcion: { nombre: string, suplemento: number }[] }[] }
  const filas = (p.data ?? []) as unknown as Fila[]
  categorias.value = (c.data ?? []).map(cat => ({
    id: cat.id, nombre: cat.nombre,
    productos: filas.filter(x => x.categoria_id === cat.id).map(x => ({
      id: x.id, nombre: x.nombre, precio: Number(x.precio), imagen: x.imagen, agotado: x.estado === 'agotado',
      alergenos: x.alergenos ?? [], alergenosRevisado: x.alergenos_revisado,
      opciones: x.modificador_grupo.map(g => ({ grupo: g.nombre, opciones: g.modificador_opcion.map(o => ({ nombre: o.nombre, suplemento: Number(o.suplemento) })) }))
    }))
  })).filter(cat => cat.productos.length)
})

// Lo que ve el administrador en la vista previa es exactamente lo que verá el cliente
const vista = computed<CartaPublica>(() => ({ nombre: nombre.value, alergenosModo: modo.value, aspecto: edit.value, categorias: categorias.value }))
const cambiosSinPublicar = computed(() => JSON.stringify(edit.value) !== JSON.stringify(publicado.value))
const avisoTexto = computed(() => contraste(edit.value.texto, edit.value.fondo) < 4.5)
const avisoAcento = computed(() => contraste(edit.value.acento, edit.value.fondo) < 3)

const usarPaleta = (p: typeof PALETAS[number]) => { edit.value = { ...edit.value, fondo: p.fondo, texto: p.texto, acento: p.acento } }
const guardar = async (cambios: Record<string, unknown>, ok: string) => {
  mensaje.value = error.value = ''
  trabajando.value = true
  const { error: e } = await $supabase.from('negocio').update(cambios).eq('id', sesion.miembro?.negocio_id ?? '')
  trabajando.value = false
  if (e) { error.value = e.message; return false }
  mensaje.value = ok
  return true
}
const guardarBorrador = async () => { if (await guardar({ carta_borrador: edit.value }, 'Borrador guardado. Los clientes siguen viendo la carta publicada.')) hayBorrador.value = true }
const publicar = async () => {
  if (await guardar({ carta_aspecto_anterior: publicado.value, carta_aspecto: edit.value, carta_borrador: null }, 'Publicado. Los clientes ya ven el nuevo aspecto.')) {
    anterior.value = { ...publicado.value }
    publicado.value = { ...edit.value }
    hayBorrador.value = false
  }
}
const descartar = async () => {
  if (await guardar({ carta_borrador: null }, 'Borrador descartado.')) { edit.value = { ...publicado.value }; hayBorrador.value = false }
}
const restaurar = async () => {
  if (!anterior.value) return
  const previo = anterior.value
  if (await guardar({ carta_aspecto: previo, carta_aspecto_anterior: null, carta_borrador: null }, 'Se ha restaurado el aspecto anterior.')) {
    publicado.value = { ...previo }
    edit.value = { ...previo }
    anterior.value = null
    hayBorrador.value = false
  }
}
const cambiarModo = async (v: string) => {
  const anteriorModo = modo.value
  modo.value = v as ModoAlergenos
  if (!await guardar({ alergenos_modo: v }, 'Forma de mostrar los alérgenos guardada.')) modo.value = anteriorModo
}

const subirPortada = async (e: Event) => {
  const archivo = (e.target as HTMLInputElement).files?.[0]
  if (!archivo || !sesion.miembro) return
  error.value = ''
  try {
    const blob = await reducirImagen(archivo, 1400)
    const ruta = `${sesion.miembro.negocio_id}/portada-${Date.now()}.webp`
    const { error: e1 } = await $supabase.storage.from('productos').upload(ruta, blob, { contentType: 'image/webp' })
    if (e1) throw e1
    edit.value = { ...edit.value, portada: $supabase.storage.from('productos').getPublicUrl(ruta).data.publicUrl }
  } catch (err) { error.value = (err as Error).message }
}
const FUENTES_LISTA = (Object.keys(FUENTES) as Fuente[]).map(k => ({ label: FUENTES[k].etiqueta, value: k }))
</script>

<template>
  <section class="flex flex-col gap-6">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-2xl font-semibold">Aspecto de la carta</h1>
        <p class="text-muted max-w-prose">Cambia colores, letra y portada de la carta que ven tus clientes. Mira cómo queda antes de publicarla.</p>
      </div>
      <UButton to="/admin/carta-publica" variant="soft" color="neutral" icon="i-lucide-qr-code" size="lg">Ver el QR</UButton>
    </header>

    <div class="flex flex-col gap-2">
      <h2 class="font-medium">Combinaciones listas</h2>
      <div class="flex flex-wrap gap-2">
        <UButton
          v-for="p in PALETAS" :key="p.nombre" type="button" variant="outline" color="neutral" size="lg"
          @click="usarPaleta(p)"
        >
          <span class="size-5 rounded-full border border-default" :style="{ background: p.fondo }" />
          <span class="size-5 rounded-full" :style="{ background: p.acento }" />
          {{ p.nombre }}
        </UButton>
      </div>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <label class="flex flex-col gap-1">
        <span class="font-medium">Fondo</span>
        <input v-model="edit.fondo" type="color" class="h-12 w-full rounded-lg border border-default bg-transparent p-1">
      </label>
      <label class="flex flex-col gap-1">
        <span class="font-medium">Letra</span>
        <input v-model="edit.texto" type="color" class="h-12 w-full rounded-lg border border-default bg-transparent p-1">
      </label>
      <label class="flex flex-col gap-1">
        <span class="font-medium">Color de acento (precios y títulos)</span>
        <input v-model="edit.acento" type="color" class="h-12 w-full rounded-lg border border-default bg-transparent p-1">
      </label>
    </div>
    <p v-if="avisoTexto" class="rounded-lg border border-amber-600 p-2 text-sm" role="status">
      La letra y el fondo se parecen demasiado y costará leer la carta. Prueba con más contraste.
    </p>
    <p v-if="avisoAcento" class="rounded-lg border border-amber-600 p-2 text-sm" role="status">
      El color de acento se confunde con el fondo: los precios se verán mal.
    </p>

    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div class="flex flex-col gap-1">
        <span class="font-medium">Tipo de letra</span>
        <USelect :model-value="edit.fuente" size="xl" :items="FUENTES_LISTA" @update:model-value="(v: string) => edit = { ...edit, fuente: v as Fuente }" />
      </div>
      <div class="flex flex-col gap-1">
        <span class="font-medium">Cómo se muestran los alérgenos</span>
        <USelect
          :model-value="modo" size="xl" :items="MODOS_ALERGENOS.map(m => ({ label: m.etiqueta, value: m.valor }))"
          @update:model-value="cambiarModo"
        />
        <span class="text-xs text-muted">Este ajuste se guarda al momento.</span>
      </div>
    </div>

    <div class="flex flex-col gap-2">
      <span class="font-medium">Imagen de portada (opcional)</span>
      <input type="file" accept="image/*" class="min-h-12" @change="subirPortada">
      <div v-if="edit.portada">
        <UButton type="button" variant="outline" color="neutral" @click="edit = { ...edit, portada: null }">Quitar portada</UButton>
      </div>
    </div>

    <div class="flex flex-wrap gap-2 items-center">
      <UButton size="xl" :loading="trabajando" :disabled="!cambiosSinPublicar" @click="publicar">Publicar</UButton>
      <UButton size="xl" variant="outline" :loading="trabajando" @click="guardarBorrador">Guardar borrador</UButton>
      <UButton v-if="hayBorrador || cambiosSinPublicar" size="xl" variant="ghost" color="neutral" @click="descartar">Descartar cambios</UButton>
      <UButton v-if="anterior" size="xl" variant="ghost" color="neutral" icon="i-lucide-undo-2" @click="restaurar">Restaurar el aspecto anterior</UButton>
    </div>
    <p v-if="cambiosSinPublicar" class="text-sm text-muted">Hay cambios sin publicar: tus clientes todavía ven la versión anterior.</p>
    <p v-if="mensaje" role="status">{{ mensaje }}</p>
    <p v-if="error" class="text-red-600" role="alert">{{ error }}</p>

    <div class="flex flex-col gap-2">
      <h2 class="font-medium">Vista previa (como la verá el cliente)</h2>
      <div class="rounded-2xl border border-default overflow-hidden max-h-[70dvh] overflow-y-auto" aria-label="Vista previa de la carta">
        <p v-if="!categorias.length" class="p-6 text-center text-muted">Añade productos en «Carta» para ver cómo queda.</p>
        <CartaVista v-else :carta="vista" />
      </div>
    </div>
  </section>
</template>
