/**
 * Ajustes de la pantalla de Preparación. Se guardan en cada dispositivo (cada pantalla tiene los suyos)
 * y se mantienen aunque se recargue la página.
 * - Sonido: el navegador solo deja sonar el audio tras tocar la pantalla. Si el sonido quedó activado,
 *   el primer toque tras recargar lo vuelve a habilitar sin que haya que pulsar nada más.
 * - Tamaño del texto: escala todo el contenido de la pantalla, de tablet a televisor.
 */
const CLAVE_SONIDO = 'kx-prep-sonido'
const CLAVE_TEXTO = 'kx-prep-texto'
export const ESCALA_MIN = 0.7
export const ESCALA_MAX = 2
const PASO = 0.1

let ctx: AudioContext | null = null
const habilitarAudio = () => {
  try {
    ctx ??= new AudioContext()
    void ctx.resume()
  } catch { /* sin audio en este navegador */ }
}

export const usePrepAjustes = () => {
  const sonido = useState('prep-sonido', () => false)
  const escala = useState('prep-escala', () => 1)
  const iniciado = useState('prep-ajustes-iniciados', () => false)

  const guardar = (clave: string, valor: string) => { try { localStorage.setItem(clave, valor) } catch { /* sin almacenamiento */ } }

  /** Lee lo guardado. Se llama una vez, ya en el navegador. */
  const iniciar = () => {
    if (iniciado.value) return
    iniciado.value = true
    try {
      const e = Number(localStorage.getItem(CLAVE_TEXTO))
      if (e >= ESCALA_MIN && e <= ESCALA_MAX) escala.value = e
      sonido.value = localStorage.getItem(CLAVE_SONIDO) === '1'
    } catch { /* sin almacenamiento */ }
    if (sonido.value) {
      // Tras recargar, el primer toque en cualquier sitio vuelve a habilitar el audio
      const alTocar = () => { habilitarAudio(); window.removeEventListener('pointerdown', alTocar); window.removeEventListener('keydown', alTocar) }
      window.addEventListener('pointerdown', alTocar)
      window.addEventListener('keydown', alTocar)
    }
  }

  const alternarSonido = () => {
    sonido.value = !sonido.value
    guardar(CLAVE_SONIDO, sonido.value ? '1' : '0')
    if (sonido.value) { habilitarAudio(); pitar(true) }
  }

  const cambiarEscala = (delta: number) => {
    escala.value = Math.min(ESCALA_MAX, Math.max(ESCALA_MIN, Math.round((escala.value + delta * PASO) * 10) / 10))
    guardar(CLAVE_TEXTO, String(escala.value))
  }
  const masTexto = () => cambiarEscala(1)
  const menosTexto = () => cambiarEscala(-1)

  /** Pitido de pedido nuevo. `permitido` deja que cada área lo apague. */
  const pitar = (permitido = true) => {
    if (!sonido.value || !permitido || !ctx || ctx.state !== 'running') return
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.value = 880
    g.gain.value = 0.2
    o.connect(g).connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + 0.35)
  }

  return { sonido, escala, iniciar, alternarSonido, masTexto, menosTexto, pitar }
}
