<script setup lang="ts">
import QRCode from 'qrcode'

definePageMeta({ layout: 'admin', middleware: 'rol', roles: ['administrador', 'encargado'] })
useHead({ title: 'Carta pública · Kommandex' })

const { $supabase } = useNuxtApp()
interface QrItem { etiqueta: string, url: string, img: string }
const local = ref<QrItem | null>(null)
const mesas = ref<QrItem[]>([])
const cargando = ref(true)
const imprimir = () => window.print()

onMounted(async () => {
  const { data: n } = await $supabase.from('negocio').select('nombre, codigo_local').maybeSingle()
  if (n) {
    const base = `${window.location.origin}/c/${n.codigo_local}`
    const hacer = async (etiqueta: string, url: string): Promise<QrItem> => ({ etiqueta, url, img: await QRCode.toDataURL(url, { margin: 1, width: 400 }) })
    local.value = await hacer(n.nombre, base)
    const { data: m } = await $supabase.from('mesa').select('numero, tipo').order('numero')
    mesas.value = await Promise.all((m ?? []).filter(x => x.tipo === 'mesa').map(x => hacer(`Mesa ${x.numero}`, `${base}?mesa=${encodeURIComponent(x.numero)}`)))
  }
  cargando.value = false
})
</script>

<template>
  <section class="flex flex-col gap-6">
    <header class="print:hidden flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-2xl font-semibold">Carta pública</h1>
        <p class="text-muted max-w-prose">Tus clientes ven la carta escaneando un QR. Imprímelos y pégalos en la entrada o en cada mesa: la carta siempre está al día.</p>
      </div>
      <UButton icon="i-lucide-printer" size="lg" @click="imprimir">Imprimir</UButton>
    </header>

    <p v-if="cargando" class="text-muted">Generando códigos…</p>

    <div v-if="local" class="rounded-2xl border border-default p-4 flex flex-col sm:flex-row items-center gap-4 break-inside-avoid">
      <img :src="local.img" :alt="`QR de la carta de ${local.etiqueta}`" class="size-44 bg-white p-1 rounded">
      <div class="text-center sm:text-left">
        <strong class="text-lg">QR del local</strong>
        <p class="text-sm text-muted">Para la entrada o la barra.</p>
        <NuxtLink :to="local.url" target="_blank" class="underline break-all text-sm">{{ local.url }}</NuxtLink>
      </div>
    </div>

    <div v-if="mesas.length">
      <h2 class="font-semibold text-lg mb-3">Un QR por mesa</h2>
      <ul class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        <li v-for="m in mesas" :key="m.etiqueta" class="rounded-2xl border border-default p-3 flex flex-col items-center gap-1 break-inside-avoid">
          <img :src="m.img" :alt="`QR de la carta, ${m.etiqueta}`" class="w-full max-w-36 bg-white p-1 rounded">
          <strong>{{ m.etiqueta }}</strong>
        </li>
      </ul>
    </div>
    <p v-else-if="!cargando" class="text-muted print:hidden">Cuando crees mesas, aquí aparecerá un QR para cada una.</p>
  </section>
</template>
