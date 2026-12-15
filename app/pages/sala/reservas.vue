<script setup lang="ts">
definePageMeta({ layout: 'sala', middleware: 'rol', roles: ['camarero', 'encargado', 'administrador'] })
</script>

<template>
  <AppReservas />
</template>
