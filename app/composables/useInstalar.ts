// Instalar la aplicación en el dispositivo (PWA).
// Chrome y Edge en Android y en escritorio ofrecen un aviso propio; en iPhone y iPad hay que hacerlo desde «Compartir».
interface EventoInstalar extends Event { prompt: () => Promise<void>, userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

const guardado = shallowRef<EventoInstalar | null>(null)
const instalada = ref(false)
let escuchando = false

export const useInstalar = () => {
  const ayuda = useState<boolean>('kx-ayuda-instalar', () => false)

  if (import.meta.client && !escuchando) {
    escuchando = true
    instalada.value = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); guardado.value = e as EventoInstalar })
    window.addEventListener('appinstalled', () => { instalada.value = true; guardado.value = null })
  }

  const esIos = () => import.meta.client && /iphone|ipad|ipod/i.test(navigator.userAgent)
  const instalar = async () => {
    if (guardado.value) {
      const e = guardado.value
      guardado.value = null
      await e.prompt()
      return
    }
    // Sin aviso del navegador: se explican los pasos
    ayuda.value = true
  }
  return { instalada, ayuda, instalar, esIos, puedeInstalarYa: computed(() => !!guardado.value) }
}
