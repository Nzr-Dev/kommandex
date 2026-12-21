import { TARDIA_MINUTOS_POR_DEFECTO, cuerpoParaEnviar, minutosGuardada, siguientePaso, type DecisionCola } from '../../shared/cola'

// Cola de comandas sin conexión. Cada envío lleva su clave única, así que reintentarlo
// nunca duplica la comanda aunque la primera petición sí llegara al servidor.
// Regla de oro: nada se descarta solo. Las comandas antiguas esperan a que alguien decida.
export interface EnvioPendiente {
  id: string
  mesa: string
  creado: number
  cuerpo: Record<string, unknown>
  /** Texto corto para reconocer la comanda al revisarla («2× Cerveza, 1× Tortilla») */
  resumen?: string
  error?: string
  /** Lo que decidió una persona sobre una comanda antigua */
  decision?: DecisionCola
}

export const esErrorDeRed = (e: unknown) => !(e as { statusCode?: number }).statusCode

export const useColaEnvios = () => {
  const { $supabase } = useNuxtApp()
  const sesion = useSesionStore()
  const pendientes = useState<EnvioPendiente[]>('cola-envios', () => [])
  const enviando = useState('cola-enviando', () => false)
  const ahora = useState('cola-ahora', () => Date.now())

  const umbral = () => sesion.negocio?.tardia_minutos ?? TARDIA_MINUTOS_POR_DEFECTO
  /** Comandas que esperan una decisión: llevan más del tiempo configurado y nadie ha decidido */
  const porRevisar = computed(() => pendientes.value.filter(p => !p.error && !p.decision && siguientePaso(p.creado, ahora.value, umbral()) === 'esperar_decision'))

  const cargar = async () => {
    pendientes.value = await leerCola<EnvioPendiente>()
    ahora.value = Date.now()
    void pedirAlmacenamientoPersistente()
  }
  const persistir = () => guardarCola(pendientes.value)

  const encolar = (mesa: string, cuerpo: Record<string, unknown>, resumen?: string) => {
    pendientes.value = [...pendientes.value, { id: String(cuerpo.claveUnica), mesa, creado: Date.now(), cuerpo, resumen }]
    void persistir()
  }
  const quitar = (id: string) => {
    pendientes.value = pendientes.value.filter(p => p.id !== id)
    void persistir()
  }
  /** Una persona decide qué hacer con una comanda antigua. «descartar» lo confirma la pantalla antes de llamar aquí. */
  const decidir = async (id: string, decision: DecisionCola | 'descartar') => {
    if (decision === 'descartar') { quitar(id); return }
    pendientes.value = pendientes.value.map(p => p.id === id ? { ...p, decision, error: undefined } : p)
    await persistir()
    void vaciar()
  }
  /** Quita el error para volver a intentarlo */
  const reintentarUna = async (id: string) => {
    pendientes.value = pendientes.value.map(p => p.id === id ? { ...p, error: undefined } : p)
    await persistir()
    void vaciar()
  }

  /** Si otro envío pendiente ya abrió la cuenta de esa mesa, el siguiente se añade a ella. */
  const cuentaAbierta = async (mesaId: string) => {
    const { data } = await $supabase.from('cuenta_mesa').select('cuenta_id').eq('mesa_id', mesaId).eq('abierta', true).maybeSingle()
    return (data?.cuenta_id as string | undefined) ?? null
  }

  const vaciar = async () => {
    ahora.value = Date.now()
    if (enviando.value || !pendientes.value.length || !sesion.hayUsuario) return
    enviando.value = true
    try {
      for (const p of [...pendientes.value]) {
        if (p.error) continue
        // Las antiguas no se envían solas: esperan a que alguien decida
        if (siguientePaso(p.creado, ahora.value, umbral(), p.decision) === 'esperar_decision') continue
        const cuerpo = cuerpoParaEnviar(p.cuerpo, p.creado, p.decision)
        try {
          await sesion.api('/api/comandas/enviar', cuerpo)
          quitar(p.id)
        } catch (e) {
          if (esErrorDeRed(e)) break // seguimos sin conexión: se reintenta luego
          const mesaIds = p.cuerpo.mesaIds as string[] | undefined
          const cuenta = mesaIds?.[0] ? await cuentaAbierta(mesaIds[0]) : null
          if (cuenta) {
            try {
              await sesion.api('/api/comandas/enviar', { ...cuerpo, cuentaId: cuenta, mesaIds: undefined, etiqueta: undefined, comensales: undefined })
              quitar(p.id)
              continue
            } catch (e2) {
              if (esErrorDeRed(e2)) break
            }
          }
          // El rechazo no borra nada: la comanda sigue guardada y se avisa
          pendientes.value = pendientes.value.map(x => x.id === p.id
            ? { ...x, error: (e as { data?: { statusMessage?: string }, statusMessage?: string }).data?.statusMessage ?? (e as { statusMessage?: string }).statusMessage ?? 'El servidor rechazó el envío' }
            : x)
          void persistir()
        }
      }
    } finally { enviando.value = false }
  }

  return { pendientes, porRevisar, enviando, ahora, cargar, encolar, descartar: quitar, decidir, reintentarUna, vaciar, minutosGuardada }
}
