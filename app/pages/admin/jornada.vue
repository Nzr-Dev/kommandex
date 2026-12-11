<script setup lang="ts">
import type { Resumen } from '~/components/admin/AdminResumen.vue'

definePageMeta({ layout: 'admin', middleware: 'rol', roles: ['administrador', 'encargado'] })
const sesion = useSesionStore()
const { puede } = usePermisos()
const datos = ref<{ jornada: { id: string, apertura: string } | null, resumen: Resumen | null, abiertas: number } | null>(null)
const error = ref('')
const cerrando = ref(false)
const aviso = ref('')

const cargar = async () => {
  try { datos.value = await sesion.api('/api/jornada/resumen') } catch (e) { error.value = (e as { statusMessage?: string }).statusMessage ?? 'No se pudo cargar' }
}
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
      </template>
    </template>
  </section>
</template>
