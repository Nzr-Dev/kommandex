<script setup lang="ts">
definePageMeta({ layout: 'publico' })
useHead({ title: 'Nueva contraseña · Kommandex' })

const { $supabase } = useNuxtApp()
const clave = ref('')
const repetir = ref('')
const cargando = ref(false)
const error = ref('')
const hecho = ref(false)
const hayEnlace = ref<boolean | null>(null) // null: comprobando

onMounted(async () => {
  // El enlace del correo trae una sesión temporal; la librería la lee de la dirección
  await new Promise(r => setTimeout(r, 400))
  const { data } = await $supabase.auth.getSession()
  hayEnlace.value = !!data.session
})

const guardar = async () => {
  error.value = ''
  if (clave.value.length < 8) { error.value = 'La contraseña necesita al menos 8 caracteres'; return }
  if (clave.value !== repetir.value) { error.value = 'Las contraseñas no coinciden'; return }
  cargando.value = true
  const { error: e } = await $supabase.auth.updateUser({ password: clave.value })
  cargando.value = false
  if (e) { error.value = 'No se pudo cambiar la contraseña. Pide un enlace nuevo.'; return }
  hecho.value = true
}
</script>

<template>
  <main class="flex-1 flex flex-col items-center gap-6 px-4 py-10 md:py-14">
    <div class="flex flex-col items-center gap-3 text-center text-navy-900 dark:text-white">
      <BaseLogoKommandex :tamano="72" />
      <h1 class="text-3xl font-bold">Nueva contraseña</h1>
    </div>
    <div class="w-full max-w-md rounded-2xl border border-default p-6 shadow-sm flex flex-col gap-4">
      <template v-if="hecho">
        <p class="text-center" role="status">Contraseña cambiada correctamente.</p>
        <UButton to="/app" size="xl" block>Continuar</UButton>
      </template>
      <template v-else-if="hayEnlace === false">
        <p class="text-center" role="alert">Este enlace no es válido o ha caducado.</p>
        <UButton to="/recuperar" size="xl" block>Pedir un enlace nuevo</UButton>
      </template>
      <form v-else-if="hayEnlace" class="flex flex-col gap-4" @submit.prevent="guardar">
        <UInput v-model="clave" size="xl" type="password" placeholder="Contraseña nueva (mínimo 8)" autocomplete="new-password" />
        <UInput v-model="repetir" size="xl" type="password" placeholder="Repite la contraseña" autocomplete="new-password" />
        <UButton type="submit" size="xl" block :loading="cargando">Guardar contraseña</UButton>
        <p v-if="error" class="text-error text-center" role="alert">{{ error }}</p>
      </form>
      <p v-else class="text-center text-muted">Comprobando el enlace…</p>
    </div>
  </main>
</template>
