<script setup lang="ts">
import { ALERGENOS, alergenoPorId } from '~~/shared/alergenos'
import { FUENTES, type CartaPublica } from '~~/shared/cartaAspecto'

// La carta tal y como la ve el cliente. La usa la página pública y la vista previa del administrador.
const props = defineProps<{ carta: CartaPublica }>()
const eur = (n: number) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(n)
const modo = computed(() => props.carta.alergenosModo)
const estilo = computed(() => ({
  '--c-fondo': props.carta.aspecto.fondo,
  '--c-texto': props.carta.aspecto.texto,
  '--c-acento': props.carta.aspecto.acento,
  fontFamily: FUENTES[props.carta.aspecto.fuente].familia
}))
const nombres = (ids: string[]) => ids.map(i => alergenoPorId(i)?.nombre).filter(Boolean).join(', ')
// La leyenda solo enseña los alérgenos que se usan en esta carta
const usados = computed(() => {
  const s = new Set(props.carta.categorias.flatMap(c => c.productos.flatMap(p => p.alergenos)))
  return ALERGENOS.filter(a => s.has(a.id))
})
const hayPendientes = computed(() => props.carta.categorias.some(c => c.productos.some(p => !p.alergenosRevisado)))
</script>

<template>
  <div class="carta min-h-full" :style="estilo">
    <img v-if="carta.aspecto.portada" :src="carta.aspecto.portada" alt="" class="w-full max-h-52 object-cover">
    <main class="mx-auto w-full max-w-2xl p-4 pb-12 flex flex-col gap-6">
      <header class="text-center pt-4">
        <h1 class="text-3xl font-semibold">{{ carta.nombre }}</h1>
        <p class="opacity-70 text-sm">Precios con IVA incluido</p>
      </header>

      <section v-for="c in carta.categorias" :key="c.id" class="flex flex-col gap-3">
        <h2 class="text-xl font-semibold pb-1 borde-acento">{{ c.nombre }}</h2>
        <article v-for="p in c.productos" :key="p.id" class="flex gap-3 items-start" :class="{ 'opacity-50': p.agotado }">
          <img v-if="p.imagen" :src="p.imagen" alt="" loading="lazy" class="size-16 rounded object-cover shrink-0">
          <div class="flex-1 flex flex-col gap-1">
            <div class="flex justify-between gap-2">
              <strong>{{ p.nombre }}</strong>
              <span class="whitespace-nowrap acento">{{ eur(p.precio) }}</span>
            </div>
            <p v-if="p.agotado" class="text-sm">Agotado</p>
            <p v-for="g in p.opciones" :key="g.grupo" class="text-sm opacity-70">
              {{ g.grupo }}: {{ g.opciones.map(o => o.suplemento ? `${o.nombre} (+${eur(o.suplemento)})` : o.nombre).join(', ') }}
            </p>
            <!-- Alérgenos: indicados, sin alérgenos o sin indicar (nunca se da por «sin alérgenos» lo que no se ha revisado) -->
            <template v-if="p.alergenosRevisado">
              <ul v-if="p.alergenos.length && modo !== 'texto'" class="flex flex-wrap gap-1.5 items-center" aria-label="Alérgenos">
                <li v-for="a in p.alergenos" :key="a" class="flex items-center gap-1">
                  <CartaAlergenoBola :id="a" :tamano="24" />
                  <span v-if="modo === 'bolitas_texto'" class="text-xs">{{ alergenoPorId(a)?.nombre }}</span>
                </li>
              </ul>
              <p v-else-if="p.alergenos.length" class="text-xs">Alérgenos: {{ nombres(p.alergenos) }}</p>
              <p v-else class="text-xs opacity-70">Sin alérgenos</p>
            </template>
            <p v-else class="text-xs italic opacity-70">Alérgenos sin indicar: consulta al personal.</p>
          </div>
        </article>
      </section>

      <section v-if="modo !== 'texto' && usados.length" class="pt-4 leyenda" aria-label="Leyenda de alérgenos">
        <h2 class="font-semibold mb-2">Alérgenos</h2>
        <ul class="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
          <li v-for="a in usados" :key="a.id" class="flex items-center gap-2"><CartaAlergenoBola :id="a.id" :tamano="24" />{{ a.nombre }}</li>
        </ul>
      </section>
      <p class="text-xs opacity-70 text-center">
        Si tienes alguna alergia o intolerancia, díselo siempre al personal.
        <template v-if="hayPendientes"> Los productos sin información de alérgenos deben consultarse.</template>
      </p>
    </main>
  </div>
</template>

<style scoped>
.carta { background: var(--c-fondo); color: var(--c-texto); }
.acento { color: var(--c-acento); font-weight: 600; }
.borde-acento { border-bottom: 2px solid var(--c-acento); }
.leyenda { border-top: 1px solid color-mix(in srgb, var(--c-texto) 25%, transparent); }
</style>
