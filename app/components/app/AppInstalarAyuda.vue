<script setup lang="ts">
// Pasos para instalar cuando el navegador no ofrece su propio aviso. Un único componente, en app.vue.
const { ayuda, esIos } = useInstalar()
</script>

<template>
  <UModal v-model:open="ayuda" title="Instalar Kommandex" description="Se instala como una aplicación más y se abre a pantalla completa.">
    <template #body>
      <ol v-if="esIos()" class="list-decimal pl-5 flex flex-col gap-2">
        <li>Abre esta página en <strong>Safari</strong>.</li>
        <li>Toca el botón <strong>Compartir</strong> (el cuadrado con una flecha hacia arriba).</li>
        <li>Elige <strong>Añadir a pantalla de inicio</strong> y confirma.</li>
      </ol>
      <ol v-else class="list-decimal pl-5 flex flex-col gap-2">
        <li>Abre el menú del navegador (los tres puntos).</li>
        <li>Elige <strong>Instalar aplicación</strong> o <strong>Añadir a la pantalla de inicio</strong>.</li>
        <li>Confirma. Si no ves esa opción, prueba con Chrome o Edge.</li>
      </ol>
    </template>
  </UModal>
</template>
