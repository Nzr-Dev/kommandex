<script setup lang="ts">
definePageMeta({ layout: 'publico' })
useHead({ title: 'Crear cuenta · Kommandex' })
const ruta = useRoute()
const { $supabase } = useNuxtApp()
const form = reactive({ nombre: '', apellidos: '', email: '', password: '' })
const enviado = ref(false)
const cargando = ref(false)
const error = ref('')

const registrar = async () => {
  error.value = ''
  if (form.nombre.trim().length < 2 || form.apellidos.trim().length < 2) { error.value = 'Escribe tu nombre y tus apellidos'; return }
  if (form.password.length < 8) { error.value = 'La contraseña necesita al menos 8 caracteres'; return }
  cargando.value = true
  const { error: e } = await $supabase.auth.signUp({
    email: form.email, password: form.password,
    options: { emailRedirectTo: `${window.location.origin}/registro/negocio`, data: { nombre: form.nombre.trim(), apellidos: form.apellidos.trim() } }
  })
  cargando.value = false
  if (e) { error.value = e.message; return }
  enviado.value = true
}
</script>

<template>
  <main class="flex-1 flex flex-col items-center gap-6 px-4 py-10 md:py-14">
    <div class="flex flex-col items-center gap-3 text-center text-navy-900 dark:text-white">
      <BaseLogoKommandex :tamano="72" />
      <h1 class="text-3xl font-bold">Crea tu cuenta</h1>
      <p class="text-muted">Monta tu local en minutos: carta, mesas, equipo y pantalla de Preparación.</p>
    </div>

    <div class="w-full max-w-md rounded-2xl border border-default p-6 shadow-sm flex flex-col gap-5">
      <p v-if="ruta.query.aviso === 'suscribir'" class="rounded-lg bg-navy-50 text-navy-900 border border-navy-200 p-3 text-center" role="status">
        Para suscribirte debes iniciar sesión o registrarte.
      </p>
      <p v-if="enviado" class="text-center" role="status">
        Te hemos enviado un correo. Confirma tu dirección y volverás aquí para crear tu local.
      </p>
      <form v-else class="flex flex-col gap-4" @submit.prevent="registrar">
        <div class="grid gap-4 sm:grid-cols-2">
          <UInput v-model="form.nombre" size="xl" placeholder="Nombre" autocomplete="given-name" />
          <UInput v-model="form.apellidos" size="xl" placeholder="Apellidos" autocomplete="family-name" />
        </div>
        <UInput v-model="form.email" size="xl" type="email" placeholder="Correo" autocomplete="email" />
        <UInput v-model="form.password" size="xl" type="password" placeholder="Contraseña (mínimo 8)" autocomplete="new-password" />
        <UButton type="submit" size="xl" block :loading="cargando">Crear cuenta</UButton>
        <NuxtLink :to="{ path: '/entrar', query: ruta.query }" class="text-center underline">Ya tengo cuenta</NuxtLink>
      </form>
      <p v-if="error" class="text-error text-center" role="alert">{{ error }}</p>
    </div>
  </main>
</template>
