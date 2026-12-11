// Cola de comandas sin conexión. Cada envío lleva su clave única, así que reintentarlo
// nunca duplica la comanda aunque la primera petición sí llegara al servidor.
export interface EnvioPendiente {
  id: string
  mesa: string
  creado: number
  cuerpo: Record<string, unknown>
  error?: string
}

const CLAVE = 'kommandex-cola-envios'
const leer = (): EnvioPendiente[] => {
  try { return JSON.parse(localStorage.getItem(CLAVE) ?? '[]') as EnvioPendiente[] } catch { return [] }
}
const guardar = (lista: EnvioPendiente[]) => {
  try { localStorage.setItem(CLAVE, JSON.stringify(lista)) } catch { /* sin almacenamiento: la cola vive en memoria */ }
}

export const esErrorDeRed = (e: unknown) => !(e as { statusCode?: number }).statusCode

export const useColaEnvios = () => {
  const { $supabase } = useNuxtApp()
  const sesion = useSesionStore()
  const pendientes = useState<EnvioPendiente[]>('cola-envios', () => [])
  const enviando = useState('cola-enviando', () => false)

  const cargar = () => { pendientes.value = leer() }
  const persistir = () => guardar(pendientes.value)

  const encolar = (mesa: string, cuerpo: Record<string, unknown>) => {
    pendientes.value = [...pendientes.value, { id: String(cuerpo.claveUnica), mesa, creado: Date.now(), cuerpo }]
    persistir()
  }
  const descartar = (id: string) => {
    pendientes.value = pendientes.value.filter(p => p.id !== id)
    persistir()
  }

  /** Si otro envío pendiente ya abrió la cuenta de esa mesa, el siguiente se añade a ella. */
  const cuentaAbierta = async (mesaId: string) => {
    const { data } = await $supabase.from('cuenta_mesa').select('cuenta_id').eq('mesa_id', mesaId).eq('abierta', true).maybeSingle()
    return (data?.cuenta_id as string | undefined) ?? null
  }

  const vaciar = async () => {
    if (enviando.value || !pendientes.value.length || !sesion.hayUsuario) return
    enviando.value = true
    try {
      for (const p of [...pendientes.value]) {
        if (p.error) continue
        try {
          await sesion.api('/api/comandas/enviar', p.cuerpo)
          descartar(p.id)
        } catch (e) {
          if (esErrorDeRed(e)) break // seguimos sin conexión: se reintenta luego
          const mesaIds = p.cuerpo.mesaIds as string[] | undefined
          const cuenta = mesaIds?.[0] ? await cuentaAbierta(mesaIds[0]) : null
          if (cuenta) {
            try {
              await sesion.api('/api/comandas/enviar', { ...p.cuerpo, cuentaId: cuenta, mesaIds: undefined, etiqueta: undefined, comensales: undefined })
              descartar(p.id)
              continue
            } catch (e2) {
              if (esErrorDeRed(e2)) break
            }
          }
          p.error = (e as { statusMessage?: string }).statusMessage ?? 'El servidor rechazó el envío'
          persistir()
        }
      }
    } finally { enviando.value = false }
  }

  return { pendientes, enviando, cargar, encolar, descartar, vaciar }
}
