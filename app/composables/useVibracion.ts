/**
 * Vibración al tocar botones y mesas. Activada por defecto; cada persona puede apagarla
 * desde el menú de usuario. Solo funciona en Android: Safari en iPhone no la permite.
 */
const CLAVE = 'kx-vibracion'

export const useVibracion = () => {
  const activa = useState('vibracion-activa', () => true)

  onMounted(() => {
    try { if (localStorage.getItem(CLAVE) === '0') activa.value = false } catch { /* sin almacenamiento */ }
  })

  const soportada = () => import.meta.client && typeof navigator !== 'undefined' && 'vibrate' in navigator

  const vibrar = (patron: number | number[] = 25) => {
    if (activa.value && soportada()) navigator.vibrate(patron)
  }
  const alternar = () => {
    activa.value = !activa.value
    try { localStorage.setItem(CLAVE, activa.value ? '1' : '0') } catch { /* no pasa nada */ }
    if (activa.value) vibrar(40)
  }
  return { activa, vibrar, alternar, soportada }
}
