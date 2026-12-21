// Reglas de la cola de comandas sin conexión. Son funciones puras para poder probarlas.
// Principio: NADA se descarta solo. Una comanda guardada se envía sola únicamente si es reciente;
// si lleva mucho tiempo, espera a que una persona decida qué hacer con ella.

export type DecisionCola = 'enviar' | 'registrar'
export type SiguientePaso = 'enviar_ahora' | 'esperar_decision'

export const TARDIA_MINUTOS_POR_DEFECTO = 10

export const minutosGuardada = (creado: number, ahora: number) => Math.max(0, Math.floor((ahora - creado) / 60_000))

/** ¿Se puede enviar sin preguntar? Sí si es reciente o si alguien ya decidió qué hacer con ella. */
export const siguientePaso = (creado: number, ahora: number, umbralMin: number, decision?: DecisionCola): SiguientePaso =>
  decision || minutosGuardada(creado, ahora) < umbralMin ? 'enviar_ahora' : 'esperar_decision'

/** Cuerpo que se manda al servidor según lo decidido. La hora de la comanda es siempre la real. */
export const cuerpoParaEnviar = (cuerpo: Record<string, unknown>, creado: number, decision?: DecisionCola) => ({
  ...cuerpo,
  tomadaEn: new Date(creado).toISOString(),
  tardia: decision === 'enviar',
  soloRegistrar: decision === 'registrar'
})

/** Aviso de comanda repetida: mismo producto en la misma mesa hace poco (p. ej. pedida en papel y en la app). */
export const hayRepetidas = (
  nuevas: { productoId: string, cantidad: number }[],
  existentes: { productoId: string, cantidad: number, creada: number }[],
  ahora: number,
  ventanaMin = 30
) => nuevas.filter(n => existentes.some(e =>
  e.productoId === n.productoId && e.cantidad === n.cantidad && ahora - e.creada <= ventanaMin * 60_000
)).map(n => n.productoId)
