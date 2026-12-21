<script setup lang="ts">
import { nivelAvisoJornada, type NivelAviso } from '~~/shared/jornada'

// Recordatorio de jornada sin cerrar. Solo avisa: nunca cierra nada solo ni bloquea el servicio.
// - Aviso suave (ámbar): pasó la hora de cierre. Solo lo ven administrador y encargado.
// - Aviso fuerte (rojo): ya empezó otro día de servicio y la jornada anterior sigue abierta.
//   Los camareros ven una nota discreta para que pidan al encargado que la cierre.
const { $supabase } = useNuxtApp()
const sesion = useSesionStore()
const { puede } = usePermisos()

const apertura = ref<number | null>(null)
const ahora = ref(Date.now())
const aplazado = ref(false)
let temporizador: ReturnType<typeof setInterval> | undefined

const cargar = async () => {
  ahora.value = Date.now()
  if (!sesion.miembro || !sesion.negocio?.aviso_jornada) { apertura.value = null; return }
  const { data } = await $supabase.from('jornada').select('apertura').is('cierre', null).maybeSingle()
  apertura.value = data?.apertura ? new Date(data.apertura as string).getTime() : null
}
onMounted(() => { void cargar(); temporizador = setInterval(cargar, 60_000) })
onBeforeUnmount(() => clearInterval(temporizador))
watch(() => sesion.negocio?.aviso_jornada, () => { void cargar() })

const nivel = computed<NivelAviso>(() => {
  const n = sesion.negocio
  if (!n || !n.aviso_jornada || apertura.value === null) return 'ninguno'
  return nivelAvisoJornada({
    apertura: apertura.value, ahora: ahora.value, horario: n.horario, zona: n.zona_horaria || 'Europe/Madrid',
    margenMin: n.aviso_jornada_margen_min, respaldoHoras: n.aviso_jornada_respaldo_horas
  })
})
const gestor = computed(() => puede('jornada.cerrar'))
const desde = computed(() => apertura.value === null ? '' : new Intl.DateTimeFormat('es-ES', {
  weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: sesion.negocio?.zona_horaria || 'Europe/Madrid'
}).format(apertura.value))
</script>

<template>
  <div v-if="nivel === 'fuerte' && gestor" class="border-b-2 border-red-600 bg-red-600/10 p-3 flex flex-col sm:flex-row sm:items-center gap-2 print:hidden" role="alert">
    <p class="flex-1">
      <strong>La jornada anterior sigue abierta</strong> (desde el {{ desde }}).
      Los pedidos de hoy se sumarán a ella. Ciérrala para separar las ventas de cada día.
    </p>
    <UButton to="/admin/jornada" color="error" size="lg">Cerrar la jornada anterior</UButton>
  </div>
  <div v-else-if="nivel === 'suave' && gestor && !aplazado" class="border-b border-amber-500 bg-amber-500/10 p-3 flex flex-col sm:flex-row sm:items-center gap-2 print:hidden" role="status">
    <p class="flex-1"><strong>¿Cerramos la jornada de hoy?</strong> Lleva abierta desde el {{ desde }}.</p>
    <div class="flex gap-2">
      <UButton to="/admin/jornada" size="lg">Ir a cerrar</UButton>
      <UButton size="lg" variant="ghost" color="neutral" @click="aplazado = true">Más tarde</UButton>
    </div>
  </div>
  <p v-else-if="nivel === 'fuerte'" class="border-b border-amber-500 bg-amber-500/10 px-3 py-1.5 text-sm print:hidden" role="status">
    La jornada anterior sigue abierta. Pídele al encargado que la cierre.
  </p>
</template>
