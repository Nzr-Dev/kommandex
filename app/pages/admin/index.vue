<script setup lang="ts">
import QRCode from 'qrcode'
definePageMeta({ layout: 'admin', middleware: 'rol', roles: ['administrador', 'encargado'] })

const sesion = useSesionStore()
const { $supabase } = useNuxtApp()
const negocio = ref<{ nombre: string, codigo_local: string } | null>(null)
const qr = ref('')
const urlCarta = ref('')
const bajoMinimo = ref<{ id: string, nombre: string, unidad: string, existencias: number }[]>([])
const imprimir = () => window.print()
onMounted(async () => {
  const { data } = await $supabase.from('negocio').select('nombre, codigo_local').maybeSingle()
  negocio.value = data
  if (data) {
    urlCarta.value = `${window.location.origin}/c/${data.codigo_local}`
    qr.value = await QRCode.toDataURL(urlCarta.value, { margin: 1, width: 512 })
  }
  const { data: a } = await $supabase.from('articulo').select('id, nombre, unidad, existencias, minimo')
  bajoMinimo.value = (a ?? []).filter(x => Number(x.existencias) <= Number(x.minimo))
})
</script>

<template>
  <section class="flex flex-col gap-2">
    <h1 class="text-2xl font-semibold">{{ negocio?.nombre }}</h1>
    <p>Hola, {{ sesion.miembro?.apodo }}.</p>
    <p v-if="negocio">
      Código de local para tus empleados: <strong class="text-xl tracking-widest">{{ negocio.codigo_local }}</strong>
    </p>
    <div v-if="bajoMinimo.length" class="border border-amber-500 rounded-xl p-3 flex flex-col gap-1">
      <strong>Stock bajo</strong>
      <NuxtLink v-for="a in bajoMinimo" :key="a.id" to="/admin/inventario" class="underline">{{ a.nombre }}: quedan {{ Number(a.existencias) }} {{ a.unidad }}</NuxtLink>
    </div>
    <div v-if="qr" class="border border-default rounded-xl p-3 flex flex-col items-start gap-2 print:border-0">
      <strong>Carta pública por QR</strong>
      <img :src="qr" alt="Código QR de la carta pública" class="size-48 bg-white p-1 rounded">
      <NuxtLink :to="urlCarta" class="underline break-all text-sm">{{ urlCarta }}</NuxtLink>
      <UButton variant="outline" class="print:hidden" @click="imprimir">Imprimir</UButton>
    </div>
    <p class="opacity-70">Empieza por las áreas (cocina, barra), después las mesas y la carta, y por último el equipo.</p>
  </section>
</template>
