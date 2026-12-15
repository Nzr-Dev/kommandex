<script setup lang="ts">
definePageMeta({ layout: 'publico' })
useHead({ title: 'Crear cuenta · Kommandex' })
const ruta = useRoute()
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
  <main class="flex-1 grid md:grid-cols-2">
    <section class="hidden md:flex flex-col justify-center gap-4 bg-(--kx-marino) text-white p-12">
      <BaseLogoKommandex :tamano="64" />
      <h1 class="text-3xl font-bold text-balance">Monta tu local en minutos</h1>
      <p class="text-white/75 max-w-sm">Carta, mesas, equipo y pantalla de Preparación. Empieza gratis.</p>
    </section>
    <section class="flex flex-col items-center justify-center gap-5 p-6 py-10">
      <h1 class="text-2xl font-bold text-navy-900 dark:text-white">Crear un negocio</h1>
      <p v-if="ruta.query.aviso === 'suscribir'" class="w-full max-w-sm rounded-lg bg-navy-50 text-navy-900 border border-navy-200 p-3 text-center" role="status">
        Para suscribirte debes iniciar sesión o registrarte.
      </p>
      <p v-if="enviado" class="max-w-sm text-center">
        Te hemos enviado un correo. Confirma tu dirección y volverás aquí para crear tu local.
      </p>
      <form v-else class="flex flex-col gap-4 w-full max-w-sm" @submit.prevent="registrar">
        <UInput v-model="form.email" size="xl" type="email" placeholder="Correo" autocomplete="email" />
        <UInput v-model="form.password" size="xl" type="password" placeholder="Contraseña (mínimo 8)" autocomplete="new-password" />
        <UButton type="submit" size="xl" block :loading="cargando">Crear cuenta</UButton>
        <NuxtLink :to="{ path: '/entrar', query: ruta.query }" class="text-center underline">Ya tengo cuenta</NuxtLink>
      </form>
      <p v-if="error" class="text-error text-center" role="alert">{{ error }}</p>
    </section>
  </main>
</template>
