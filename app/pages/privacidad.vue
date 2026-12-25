<script setup lang="ts">
definePageMeta({ layout: 'publico' })
useSeoMeta({ title: 'Privacidad · Kommandex', robots: 'index, follow' })
</script>

<template>
  <article class="mx-auto max-w-3xl px-4 py-12 flex flex-col gap-5 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:mt-4 [&_h2]:text-navy-900 dark:[&_h2]:text-white [&_ul]:list-disc [&_ul]:pl-6">
    <h1 class="text-3xl font-bold text-navy-900 dark:text-white">Privacidad</h1>
    <p class="text-sm text-muted">Última actualización: diciembre de 2026</p>
    <p>Kommandex es un proyecto de portfolio. Esta página explica, de forma sencilla, qué datos se tratan al usarlo.</p>
    <h2>Qué datos se guardan</h2>
    <ul>
      <li><strong>Cuenta de administrador:</strong> correo electrónico y contraseña (almacenada cifrada por el proveedor de autenticación).</li>
      <li><strong>Empleados:</strong> nombre o apodo, usuario y un PIN, que se guarda cifrado.</li>
      <li><strong>Trabajo de cada empleado:</strong> qué comandas toma, cuándo y con qué tiempos. Solo lo ve el administrador del local, para organizar el servicio.</li>
      <li><strong>Datos del local:</strong> carta, mesas, comandas, reservas e inventario que introduzca cada usuario.</li>
    </ul>
    <h2>Para qué se usan</h2>
    <p>Únicamente para que la aplicación funcione. No se usan para publicidad, no se venden ni se ceden a terceros.</p>
    <h2>Dónde se alojan</h2>
    <p>Los datos se guardan en Supabase y la web se sirve desde Vercel, ambos proveedores de infraestructura en la nube.</p>
    <h2>Cookies y almacenamiento</h2>
    <p>Se usa el almacenamiento del navegador solo para mantener la sesión y recordar preferencias (tema claro u oscuro, vibración, última área). No se usan cookies de seguimiento ni de publicidad.</p>
    <h2>Tus derechos</h2>
    <p>Puedes pedir que se borre tu cuenta y sus datos. Los datos de la demo son ficticios y se eliminan automáticamente.</p>
    <p><NuxtLink to="/" class="underline">Volver al inicio</NuxtLink></p>
  </article>
</template>
