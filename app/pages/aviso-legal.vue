<script setup lang="ts">
definePageMeta({ layout: 'publico' })
useSeoMeta({ title: 'Aviso legal · Kommandex', robots: 'index, follow' })
</script>

<template>
  <article class="mx-auto max-w-3xl px-4 py-12 flex flex-col gap-5 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:mt-4 [&_h2]:text-navy-900 dark:[&_h2]:text-white [&_ul]:list-disc [&_ul]:pl-6">
    <h1 class="text-3xl font-bold text-navy-900 dark:text-white">Aviso legal</h1>
    <p class="text-sm text-muted">Última actualización: diciembre de 2026</p>
    <p>Kommandex es un <strong>proyecto personal de portfolio</strong>, creado con fines demostrativos y de aprendizaje. No es un servicio comercial ni ofrece garantías de disponibilidad.</p>
    <h2>Naturaleza del servicio</h2>
    <p>La aplicación permite gestionar comandas de hostelería. No cobra pedidos, no emite facturas ni gestiona pagos. Los planes y la suscripción que aparecen en la web son una maqueta: no se realiza ningún cobro y no se solicitan datos de pago.</p>
    <h2>Uso de la demo</h2>
    <p>La demo contiene datos ficticios y se reinicia periódicamente. No introduzcas en ella datos personales reales.</p>
    <h2>Responsabilidad</h2>
    <p>El contenido y el funcionamiento se ofrecen «tal cual», sin garantía de ningún tipo. El autor no se hace responsable de los daños derivados de su uso. Nada de lo que aparece en la web constituye asesoramiento profesional.</p>
    <h2>Propiedad intelectual</h2>
    <p>El código, el diseño y los textos pertenecen a su autor. El logotipo y las capturas se muestran con fines de presentación del proyecto.</p>
    <p><NuxtLink to="/" class="underline">Volver al inicio</NuxtLink></p>
  </article>
</template>
