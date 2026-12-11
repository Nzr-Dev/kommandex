// Reloj compartido: un solo temporizador para toda la aplicación.
const ahora = ref(Date.now())
let activo = false

export const useAhora = () => {
  if (import.meta.client && !activo) {
    activo = true
    setInterval(() => { ahora.value = Date.now() }, 1000)
  }
  return ahora
}

export const minutosDesde = (iso: string | null | undefined, ahoraMs: number) =>
  iso ? Math.max(0, Math.floor((ahoraMs - new Date(iso).getTime()) / 60000)) : 0
