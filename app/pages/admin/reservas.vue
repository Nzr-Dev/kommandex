<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'rol', roles: ['encargado', 'administrador'] })
</script>

<template>
  <AppReservas />
</template>
