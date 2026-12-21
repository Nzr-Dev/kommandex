// Aviso de «jornada sin cerrar». Solo recuerda: nunca cierra nada ni bloquea el servicio.
// Con horario del local el aviso es preciso (no molesta si cierras de madrugada);
// sin horario se usa un tiempo máximo abierto.
export interface FranjaHorario { desde: string, hasta: string }
export type HorarioLocal = Record<string, FranjaHorario[]>
export type NivelAviso = 'ninguno' | 'suave' | 'fuerte'

interface Local { anio: number, mes: number, dia: number, dow: number }

const partes = (t: number, zona: string): Local & { h: number, m: number } => {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: zona, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', weekday: 'short', hourCycle: 'h23' })
  const o = Object.fromEntries(f.formatToParts(new Date(t)).map(p => [p.type, p.value]))
  const dow = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(String(o.weekday)) + 1
  return { anio: Number(o.year), mes: Number(o.month), dia: Number(o.day), dow, h: Number(o.hour), m: Number(o.minute) }
}

/** Instante (ms) de una hora local concreta en la zona horaria del local. */
const instanteLocal = (anio: number, mes: number, dia: number, h: number, m: number, zona: string) => {
  const suposicion = Date.UTC(anio, mes - 1, dia, h, m)
  const p = partes(suposicion, zona)
  const comoLocal = Date.UTC(p.anio, p.mes - 1, p.dia, p.h, p.m)
  let t = suposicion - (comoLocal - suposicion)
  // Segunda pasada por si el cambio de hora cae entre medias
  const q = partes(t, zona)
  t -= Date.UTC(q.anio, q.mes - 1, q.dia, q.h, q.m) - Date.UTC(anio, mes - 1, dia, h, m)
  return t
}

const minutos = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return (h ?? 0) * 60 + (m ?? 0)
}

interface Franja { inicio: number, fin: number }
/** Franjas de un día natural (fecha local). Una franja que acaba pasada la medianoche cuenta para el día en que empieza. */
const franjasDelDia = (horario: HorarioLocal, anio: number, mes: number, dia: number, zona: string): Franja[] => {
  const dow = String(partes(Date.UTC(anio, mes - 1, dia, 12, 0), 'UTC').dow)
  return (horario[dow] ?? []).filter(f => f.desde && f.hasta).map((f) => {
    const d = minutos(f.desde)
    const h = minutos(f.hasta)
    const ini = instanteLocal(anio, mes, dia, Math.floor(d / 60), d % 60, zona)
    const fin = instanteLocal(anio, mes, dia, Math.floor(h / 60), h % 60, zona) + (h <= d ? 86_400_000 : 0)
    return { inicio: ini, fin }
  }).sort((a, b) => a.inicio - b.inicio)
}

const hayHorario = (h: HorarioLocal | null | undefined): h is HorarioLocal => !!h && Object.values(h).some(f => f.some(x => x.desde && x.hasta))

export interface ParamsAviso {
  apertura: number
  ahora: number
  horario: HorarioLocal | null | undefined
  zona: string
  margenMin: number
  respaldoHoras: number
}

const TOLERANCIA_ANTES_MS = 3 * 3_600_000 // se puede abrir la jornada hasta 3 h antes de la primera franja

export const nivelAvisoJornada = (p: ParamsAviso): NivelAviso => {
  const abiertaH = (p.ahora - p.apertura) / 3_600_000
  if (abiertaH < 0) return 'ninguno'
  const respaldo = (): NivelAviso =>
    abiertaH >= Math.max(36, p.respaldoHoras * 2) ? 'fuerte' : abiertaH >= p.respaldoHoras ? 'suave' : 'ninguno'
  if (!hayHorario(p.horario)) return respaldo()

  // Día de servicio al que pertenece esta jornada: el que tiene una franja que contiene la apertura
  const ap = partes(p.apertura, p.zona)
  const dias = [-1, 0].map(delta => {
    const base = Date.UTC(ap.anio, ap.mes - 1, ap.dia + delta)
    const d = new Date(base)
    return { anio: d.getUTCFullYear(), mes: d.getUTCMonth() + 1, dia: d.getUTCDate() }
  })
  let propio: { anio: number, mes: number, dia: number, franjas: Franja[] } | null = null
  for (const d of dias) {
    const franjas = franjasDelDia(p.horario, d.anio, d.mes, d.dia, p.zona)
    if (franjas.some(f => p.apertura >= f.inicio - TOLERANCIA_ANTES_MS && p.apertura <= f.fin)) propio = { ...d, franjas }
  }
  if (!propio) return respaldo() // la apertura no encaja con el horario: se usa el tiempo máximo

  const finDelDia = Math.max(...propio.franjas.map(f => f.fin))
  // Primer inicio de servicio posterior a ese día (hasta 8 días por si hay días cerrados)
  let siguiente = Infinity
  for (let i = 1; i <= 8 && siguiente === Infinity; i++) {
    const d = new Date(Date.UTC(propio.anio, propio.mes - 1, propio.dia + i))
    const fr = franjasDelDia(p.horario, d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), p.zona)
    if (fr.length) siguiente = fr[0]!.inicio
  }
  if (p.ahora >= siguiente) return 'fuerte'
  if (p.ahora >= finDelDia + p.margenMin * 60_000) return 'suave'
  return 'ninguno'
}
