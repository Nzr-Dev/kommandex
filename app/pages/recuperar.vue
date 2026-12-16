<script setup lang="ts">
definePageMeta({ layout: 'publico' })
useHead({ title: 'Recuperar contraseña · Kommandex' })

const { $supabase } = useNuxtApp()
const correo = ref('')
const cargando = ref(false)
const enviado = ref(false)
const error = ref('')

const enviar = async () => {
  error.value = ''
  if (!/^\S+@\S+\.\S+$/.test(correo.value)) { error.value = 'Escribe un correo válido'; return }
  cargando.value = true
  const { error: e } = await $supabase.auth.resetPasswordForEmail(correo.value, { redirectTo: `${window.location.origin}/restablecer` })
  cargando.value = false
  // Si el correo no existe se responde igual, para no revelar quién tiene cuenta
  if (e && e.status !== 400) { error.value = 'No se pudo enviar el correo. Inténtalo de nuevo en unos minutos.'; return }
  enviado.value = true
}
</script>

<template>
  <main class="flex-1 flex flex-col items-center gap-6 px-4 py-10 md:py-14">
    <div class="flex flex-col items-center gap-3 text-center text-navy-900 dark:text-white">
      <BaseLogoKommandex :tamano="72" />
      <h1 class="text-3xl font-bold">Recuperar contraseña</h1>
      <p class="text-muted max-w-sm">Te enviaremos un enlace para elegir una contraseña nueva. Es solo para cuentas de administrador: los empleados piden un PIN nuevo a su encargado.</p>
    </div>
    <div class="w-full max-w-md rounded-2xl border border-default p-6 shadow-sm flex flex-col gap-4">
      <p v-if="enviado" class="text-center" role="status">Si ese correo tiene una cuenta, te hemos enviado un enlace. Revisa también la carpeta de spam.</p>
      <form v-else class="flex flex-col gap-4" @submit.prevent="enviar">
        <UInput v-model="correo" size="xl" type="email" placeholder="Correo" autocomplete="email" />
        <UButton type="submit" size="xl" block :loading="cargando">Enviar enlace</UButton>
      </form>
      <p v-if="error" class="text-error text-center" role="alert">{{ error }}</p>
      <NuxtLink to="/entrar" class="text-center underline">Volver a iniciar sesión</NuxtLink>
    </div>
  </main>
</template>
