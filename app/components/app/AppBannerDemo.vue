<script setup lang="ts">
const sesion = useSesionStore()
const copiado = ref(false)
const codigo = computed(() => sesion.negocio?.codigo_local ?? '')
const copiar = async () => {
  try {
    await navigator.clipboard.writeText(codigo.value.toUpperCase())
    copiado.value = true
    setTimeout(() => { copiado.value = false }, 2000)
  } catch { /* sin permiso para el portapapeles: el código se ve en pantalla */ }
}
</script>

<template>
  <div v-if="sesion.negocio?.es_demo" class="bg-navy-100 text-navy-900 text-sm px-3 py-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 print:hidden" role="status">
    <span><strong>Demo:</strong> datos ficticios y solo tuyos. Se borra tras 4 h sin usarla.</span>
    <span class="inline-flex items-center gap-1">
      Código:
      <button type="button" class="font-mono font-bold tracking-widest uppercase underline decoration-dotted" :aria-label="`Copiar el código de la demo ${codigo}`" @click="copiar">{{ codigo }}</button>
      <span v-if="copiado" class="font-semibold">¡Copiado!</span>
    </span>
    <NuxtLink to="/demo" class="underline font-semibold">Cambiar de perfil</NuxtLink>
    <button type="button" class="underline font-semibold" @click="sesion.salir()">Salir de la demo</button>
  </div>
</template>
