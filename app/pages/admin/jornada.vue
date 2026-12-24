<script setup lang="ts">
import type { Resumen } from '~/components/admin/AdminResumen.vue'

definePageMeta({ layout: 'admin', middleware: 'rol', roles: ['administrador', 'encargado'] })
const sesion = useSesionStore()
const { puede } = usePermisos()
const datos = ref<{ jornada: { id: string, apertura: string } | null, resumen: Resumen | null, abiertas: number } | null>(null)
const error = ref('')
const cerrando = ref(false)
const aviso = ref('')

interface CerradaFila { id: string, etiqueta: string | null, cerrada_en: string, cuenta_mesa: { mesa: { numero: string } | null }[] }
const cerradas = ref<CerradaFila[]>([])
const { $supabase } = useNuxtApp()

const cargar = async () => {
  try { datos.value = await sesion.api('/api/jornada/resumen') } catch (e) { error.value = (e as { statusMessage?: string }).statusMessage ?? 'No se pudo cargar' }
  const id = datos.value?.jornada?.id
  if (!id) { cerradas.value = []; return }
  const { data } = await $supabase.from('cuenta').select('id, etiqueta, cerrada_en, cuenta_mesa(mesa(numero))')
    .eq('jornada_id', id).eq('estado', 'cerrada').order('cerrada_en', { ascending: false }).limit(15)
  cerradas.value = (data ?? []) as unknown as CerradaFila[]
}
const reabrir = async (c: CerradaFila) => {
  error.value = aviso.value = ''
  try {
    await sesion.api('/api/cuentas/cerrar', { cuentaId: c.id, reabrir: true })
    aviso.value = 'Cuenta reabierta: ya aparece en la sala.'
  } catch (e) { error.value = (e as { statusMessage?: string }).statusMessage ?? 'No se pudo reabrir' }
  await cargar()
}
const nombreCuenta = (c: CerradaFila) => c.cuenta_mesa.map(x => x.mesa?.numero).filter(Boolean).join(' + ') || c.etiqueta || 'Cuenta'
onMounted(cargar)
useTiempoReal(cargar)

const cerrar = async () => {
  const d = datos.value
  if (!d?.jornada) return
  const nota = d.abiertas ? `\n\nHay ${d.abiertas} mesa(s) abiertas: seguirán abiertas en la jornada siguiente.` : ''
  if (!window.confirm(`¿Cerrar la jornada y guardar el resumen?${nota}`)) return
  cerrando.value = true
  error.value = aviso.value = ''
  try {
    const r = await sesion.api<{ total: number }>('/api/jornada/cerrar')
    aviso.value = `Jornada cerrada: ${euros(Number(r.total))}`
    await cargar()
  } catch (e) { error.value = (e as { statusMessage?: string }).statusMessage ?? 'No se pudo cerrar' } finally { cerrando.value = false }
}
</script>

<template>
  <section class="flex flex-col gap-4">
    <h1 class="text-2xl font-semibold">Jornada</h1>
    <p v-if="error" class="text-red-600" role="alert">{{ error }}</p>
    <p v-if="aviso" role="status">{{ aviso }}</p>

    <template v-if="datos">
      <p v-if="!datos.jornada" class="opacity-70">No hay ninguna jornada abierta. Se abre sola con la primera comanda.</p>
      <template v-else>
        <p>Abierta desde {{ fechaCorta(datos.jornada.apertura) }} a las {{ horaCorta(datos.jornada.apertura) }}. {{ datos.abiertas }} mesa(s) abiertas ahora.</p>
        <AdminResumen v-if="datos.resumen" :resumen="datos.resumen" />
        <UButton v-if="puede('jornada.cerrar')" size="xl" color="neutral" block :loading="cerrando" @click="cerrar">Cerrar jornada</UButton>
        <div v-if="cerradas.length && puede('cuenta.reabrir')" class="flex flex-col gap-2">
          <h2 class="text-lg font-semibold">Cuentas cerradas hoy</h2>
          <p class="text-sm opacity-70">Si te equivocaste al cerrar, reabre la cuenta. La mesa tiene que estar libre.</p>
          <ul class="flex flex-col gap-2">
            <li v-for="c in cerradas" :key="c.id" class="flex items-center justify-between gap-2 kx-tarjeta border border-default rounded-xl p-3">
              <span>Mesa {{ nombreCuenta(c) }} · {{ horaCorta(c.cerrada_en) }}</span>
              <UButton variant="outline" @click="reabrir(c)">Reabrir</UButton>
            </li>
          </ul>
        </div>
      </template>
    </template>
  </section>
</template>
