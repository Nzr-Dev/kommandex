/** Tema claro/oscuro. Siempre manual: por defecto claro y lo elegido se recuerda en el dispositivo. */
export const useTema = () => {
  const modo = useColorMode()
  const oscuro = computed({
    get: () => modo.value === 'dark',
    set: (v: boolean) => { modo.preference = v ? 'dark' : 'light' }
  })
  const alternar = () => { oscuro.value = !oscuro.value }
  return { oscuro, alternar }
}
