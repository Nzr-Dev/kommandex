<script setup lang="ts">
import QRCode from 'qrcode'

definePageMeta({ layout: 'admin', middleware: 'rol', roles: ['administrador', 'encargado'] })
useHead({ title: 'Carta pública · Kommandex' })

const { $supabase } = useNuxtApp()
const sesion = useSesionStore()
const puedeRenovar = computed(() => sesion.miembro?.rol === 'administrador')
const url = ref('')
const img = ref('')
const nombre = ref('')
const cargando = ref(true)
const confirmando = ref(false)
const aviso = ref('')
const imprimir = () => window.print()

const pintar = async (codigo: string) => {
  url.value = `${window.location.origin}/c/${codigo}`
  img.value = await QRCode.toDataURL(url.value, { margin: 1, width: 600 })
}

onMounted(async () => {
  const { data: n } = await $supabase.from('negocio').select('nombre, codigo_carta').maybeSingle()
  if (n) { nombre.value = n.nombre; await pintar(n.codigo_carta) }
  cargando.value = false
})

// Código nuevo sin caracteres ambiguos (0/o, 1/l). Si chocara con otro, se reintenta.
const codigoNuevo = () => {
  const alfabeto = 'abcdefghjkmnpqrstuvwxyz23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(10))
  return Array.from(bytes, b => alfabeto[b % alfabeto.length]).join('')
}
const renovar = async () => {
  aviso.value = ''
  for (let i = 0; i < 3; i++) {
    const nuevo = codigoNuevo()
    const { error } = await $supabase.from('negocio').update({ codigo_carta: nuevo }).eq('id', sesion.miembro?.negocio_id ?? '')
    if (!error) { await pintar(nuevo); confirmando.value = false; aviso.value = 'Listo. El QR anterior ya no funciona: imprime y cambia el de tus mesas.'; return }
  }
  aviso.value = 'No se ha podido generar un QR nuevo. Inténtalo de nuevo.'
}
</script>

<template>
  <section class="flex flex-col gap-6">
    <header class="print:hidden flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-2xl font-semibold">Carta pública</h1>
        <p class="text-muted max-w-prose">
          Un único QR para todo el local. Imprímelo una vez y pégalo donde quieras (mesas, entrada, barra): siempre muestra la carta al día.
        </p>
      </div>
      <div class="flex gap-2">
        <UButton to="/admin/carta-aspecto" icon="i-lucide-palette" variant="soft" size="lg">Aspecto de la carta</UButton>
        <UButton icon="i-lucide-printer" size="lg" @click="imprimir">Imprimir</UButton>
      </div>
    </header>

    <p v-if="cargando" class="text-muted">Generando el código…</p>

    <div v-if="img" class="rounded-2xl border border-default p-4 flex flex-col sm:flex-row items-center gap-4 break-inside-avoid">
      <img :src="img" :alt="`QR de la carta de ${nombre}`" class="size-56 bg-white p-1 rounded">
      <div class="text-center sm:text-left flex flex-col gap-1">
        <strong class="text-lg">{{ nombre }}</strong>
        <p class="text-sm text-muted">Escanéalo con el móvil para ver la carta.</p>
        <NuxtLink :to="url" target="_blank" class="underline break-all text-sm">{{ url }}</NuxtLink>
      </div>
    </div>

    <div v-if="img && puedeRenovar" class="print:hidden rounded-2xl border border-default p-4 flex flex-col gap-3">
      <h2 class="font-semibold">¿Se ha filtrado o quieres cambiarlo?</h2>
      <p class="text-sm text-muted max-w-prose">Puedes generar un QR nuevo. El anterior dejará de funcionar y tendrás que volver a imprimirlo y cambiarlo en el local.</p>
      <div v-if="!confirmando">
        <UButton color="neutral" variant="outline" icon="i-lucide-refresh-cw" @click="confirmando = true">Generar un QR nuevo</UButton>
      </div>
      <div v-else class="flex flex-col gap-2">
        <p class="font-medium text-error">Los QR que ya tienes pegados dejarán de funcionar. ¿Continuar?</p>
        <div class="flex gap-2">
          <UButton color="error" @click="renovar">Sí, generar uno nuevo</UButton>
          <UButton color="neutral" variant="ghost" @click="confirmando = false">Cancelar</UButton>
        </div>
      </div>
    </div>
    <p v-if="aviso" class="print:hidden" role="status">{{ aviso }}</p>
  </section>
</template>
