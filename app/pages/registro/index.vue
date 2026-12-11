<script setup lang="ts">
const { $supabase } = useNuxtApp()
const form = reactive({ email: '', password: '' })
const enviado = ref(false)
const cargando = ref(false)
const error = ref('')

const registrar = async () => {
  error.value = ''
  if (form.password.length < 8) { error.value = 'La contraseña necesita al menos 8 caracteres'; return }
  cargando.value = true
  const { error: e } = await $supabase.auth.signUp({
    email: form.email, password: form.password,
    options: { emailRedirectTo: `${window.location.origin}/registro/negocio` }
  })
  cargando.value = false
  if (e) { error.value = e.message; return }
  enviado.value = true
}
</script>

<template>
  <main class="min-h-dvh flex flex-col items-center justify-center gap-6 p-4">
    <BaseLogoKommandex :tamano="72" />
    <h1 class="text-2xl font-semibold">Crear un negocio</h1>
    <p v-if="enviado" class="max-w-sm text-center">
      Te hemos enviado un correo. Confirma tu dirección y volverás aquí para crear tu local.
    </p>
    <form v-else class="flex flex-col gap-4 w-full max-w-sm" @submit.prevent="registrar">
      <UInput v-model="form.email" size="xl" type="email" placeholder="Correo" autocomplete="email" />
      <UInput v-model="form.password" size="xl" type="password" placeholder="Contraseña (mínimo 8)" autocomplete="new-password" />
      <UButton type="submit" size="xl" block :loading="cargando">Crear cuenta</UButton>
      <NuxtLink to="/entrar" class="text-center underline">Ya tengo cuenta</NuxtLink>
    </form>
    <p v-if="error" class="text-red-600 text-center" role="alert">{{ error }}</p>
  </main>
</template>
