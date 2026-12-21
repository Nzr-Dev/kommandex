<script setup lang="ts">
// Comandas guardadas sin conexión. Las recientes se envían solas al volver internet; las antiguas esperan
// a que una persona decida. Nada se descarta sin confirmación.
const cola = useColaEnvios()
const confirmando = ref<string | null>(null) // id de la comanda que se va a descartar

const recientes = computed(() => cola.pendientes.value.filter(p => !p.error && !cola.porRevisar.value.includes(p)))
const conError = computed(() => cola.pendientes.value.filter(p => p.error))
const hace = (creado: number) => {
  const m = cola.minutosGuardada(creado, cola.ahora.value)
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`
}
</script>

<template>
  <div v-if="cola.pendientes.value.length" class="border-b border-amber-500 bg-amber-500/10 p-2 text-sm flex flex-col gap-2" role="status">
    <p v-for="p in recientes" :key="p.id">
      Mesa {{ p.mesa }}: guardada, se enviará sola al volver la conexión.
    </p>

    <section v-for="p in cola.porRevisar.value" :key="p.id" class="rounded-lg border border-amber-600 bg-default p-3 flex flex-col gap-2">
      <p>
        <strong>Mesa {{ p.mesa }}: esta comanda se tomó hace {{ hace(p.creado) }}.</strong>
        <template v-if="p.resumen"><br>{{ p.resumen }}</template>
      </p>
      <p class="text-muted">Sigue guardada. ¿Qué hacemos con ella?</p>
      <div class="flex flex-col sm:flex-row gap-2">
        <UButton size="lg" @click="cola.decidir(p.id, 'enviar')">Enviar a preparación</UButton>
        <UButton size="lg" variant="outline" @click="cola.decidir(p.id, 'registrar')">Ya servida: solo registrar en la cuenta</UButton>
        <UButton v-if="confirmando !== p.id" size="lg" variant="ghost" color="neutral" @click="confirmando = p.id">Descartar</UButton>
      </div>
      <div v-if="confirmando === p.id" class="rounded-lg border border-red-600 p-2 flex flex-col gap-2">
        <p class="font-medium">Se perderá esta comanda y no se podrá recuperar. ¿Seguro?</p>
        <div class="flex gap-2">
          <UButton color="error" @click="cola.decidir(p.id, 'descartar'); confirmando = null">Sí, descartar</UButton>
          <UButton color="neutral" variant="ghost" @click="confirmando = null">Cancelar</UButton>
        </div>
      </div>
    </section>

    <section v-for="p in conError" :key="p.id" class="rounded-lg border border-red-600 bg-default p-3 flex flex-col gap-2">
      <p><strong>Mesa {{ p.mesa }}: no se pudo enviar.</strong> {{ p.error }}<template v-if="p.resumen"><br>{{ p.resumen }}</template></p>
      <p class="text-muted">La comanda sigue guardada en este dispositivo.</p>
      <div class="flex gap-2">
        <UButton size="lg" variant="outline" @click="cola.reintentarUna(p.id)">Reintentar</UButton>
        <UButton v-if="confirmando !== p.id" size="lg" variant="ghost" color="neutral" @click="confirmando = p.id">Descartar</UButton>
      </div>
      <div v-if="confirmando === p.id" class="rounded-lg border border-red-600 p-2 flex flex-col gap-2">
        <p class="font-medium">Se perderá esta comanda y no se podrá recuperar. ¿Seguro?</p>
        <div class="flex gap-2">
          <UButton color="error" @click="cola.decidir(p.id, 'descartar'); confirmando = null">Sí, descartar</UButton>
          <UButton color="neutral" variant="ghost" @click="confirmando = null">Cancelar</UButton>
        </div>
      </div>
    </section>
  </div>
</template>
