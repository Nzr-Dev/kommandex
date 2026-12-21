<script setup lang="ts">
import { ALERGENOS } from '~~/shared/alergenos'

// Selector de alérgenos de un producto. Tres situaciones distintas:
// - «Seleccionar»: se marcan los alérgenos que contiene.
// - «Sin alérgenos»: el administrador confirma que no tiene ninguno.
// - «Lo haré después»: sin indicar; la carta pública avisará de que se consulte al personal.
export interface ValorAlergenos { alergenos: string[], alergenos_revisado: boolean }
const props = defineProps<{ modelValue: ValorAlergenos }>()
const emit = defineEmits<{ 'update:modelValue': [v: ValorAlergenos] }>()

type Modo = 'seleccionar' | 'ninguno' | 'despues'
const modo = computed<Modo>(() => !props.modelValue.alergenos_revisado ? 'despues' : props.modelValue.alergenos.length ? 'seleccionar' : 'ninguno')
// Si se elige «Seleccionar» sin marcar nada todavía, se recuerda aparte para seguir mostrando la lista
const eligiendo = ref(false)
const mostrarLista = computed(() => eligiendo.value || modo.value === 'seleccionar')

const MODOS: { valor: Modo, etiqueta: string }[] = [
  { valor: 'seleccionar', etiqueta: 'Seleccionar' },
  { valor: 'ninguno', etiqueta: 'Sin alérgenos' },
  { valor: 'despues', etiqueta: 'Lo haré después' }
]
const elegir = (m: Modo) => {
  eligiendo.value = m === 'seleccionar'
  if (m === 'ninguno') emit('update:modelValue', { alergenos: [], alergenos_revisado: true })
  else if (m === 'despues') emit('update:modelValue', { alergenos: [], alergenos_revisado: false })
  else emit('update:modelValue', { alergenos: props.modelValue.alergenos, alergenos_revisado: props.modelValue.alergenos.length > 0 })
}
const alternar = (id: string) => {
  const actuales = props.modelValue.alergenos
  const nuevos = actuales.includes(id) ? actuales.filter(a => a !== id) : [...actuales, id]
  emit('update:modelValue', { alergenos: nuevos, alergenos_revisado: nuevos.length > 0 })
}
const activo = (m: Modo) => (m === 'seleccionar' ? mostrarLista.value : !eligiendo.value && modo.value === m)
</script>

<template>
  <div class="flex flex-col gap-2">
    <p class="font-medium">Alérgenos</p>
    <div class="flex flex-wrap gap-2" role="group" aria-label="Alérgenos del producto">
      <UButton
        v-for="m in MODOS" :key="m.valor" type="button" size="lg"
        :variant="activo(m.valor) ? 'solid' : 'outline'" :color="activo(m.valor) ? 'primary' : 'neutral'"
        :aria-pressed="activo(m.valor)" @click="elegir(m.valor)"
      >{{ m.etiqueta }}</UButton>
    </div>
    <p v-if="modo === 'despues' && !eligiendo" class="text-sm text-muted">
      Hasta que lo indiques, la carta pública dirá «Alérgenos sin indicar: consulta al personal».
    </p>
    <ul v-if="mostrarLista" class="grid grid-cols-1 sm:grid-cols-2 gap-1">
      <li v-for="a in ALERGENOS" :key="a.id">
        <button
          type="button" class="w-full min-h-11 flex items-center gap-2 rounded-lg border px-2 text-left"
          :class="modelValue.alergenos.includes(a.id) ? 'border-primary bg-primary/10' : 'border-default'"
          :aria-pressed="modelValue.alergenos.includes(a.id)" @click="alternar(a.id)"
        >
          <CartaAlergenoBola :id="a.id" :tamano="26" />
          <span class="flex-1">{{ a.nombre }}</span>
          <UIcon v-if="modelValue.alergenos.includes(a.id)" name="i-lucide-check" />
        </button>
      </li>
    </ul>
    <p class="text-xs text-muted">Declarar los alérgenos es responsabilidad del local. Revísalos siempre con tu cocina.</p>
  </div>
</template>
