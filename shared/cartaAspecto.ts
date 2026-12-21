// Aspecto de la carta pública: colores, tipografía y portada. Se edita como borrador y se publica.
export type Fuente = 'moderna' | 'clasica' | 'redondeada' | 'elegante' | 'maquina'

export interface AspectoCarta {
  fondo: string
  texto: string
  acento: string
  fuente: Fuente
  portada: string | null
}

// Tipografías del sistema: no se cargan fuentes de terceros (más rápido y respeta la privacidad del cliente).
export const FUENTES: Record<Fuente, { etiqueta: string, familia: string }> = {
  moderna: { etiqueta: 'Moderna', familia: 'Inter, ui-sans-serif, system-ui, sans-serif' },
  clasica: { etiqueta: 'Clásica con serifa', familia: 'Georgia, \'Times New Roman\', serif' },
  redondeada: { etiqueta: 'Redondeada', familia: '\'Nunito\', \'Quicksand\', ui-rounded, \'SF Pro Rounded\', system-ui, sans-serif' },
  elegante: { etiqueta: 'Elegante', familia: '\'Palatino Linotype\', Palatino, \'Book Antiqua\', Georgia, serif' },
  maquina: { etiqueta: 'Máquina de escribir', familia: '\'Courier New\', Courier, monospace' }
}

export const ASPECTO_POR_DEFECTO: AspectoCarta = { fondo: '#ffffff', texto: '#0b1f3a', acento: '#1e5fbf', fuente: 'moderna', portada: null }

export const PALETAS: { nombre: string, fondo: string, texto: string, acento: string }[] = [
  { nombre: 'Claro', fondo: '#ffffff', texto: '#0b1f3a', acento: '#1e5fbf' },
  { nombre: 'Crema', fondo: '#fbf6ec', texto: '#3b2a1a', acento: '#b5651d' },
  { nombre: 'Oscuro', fondo: '#0f172a', texto: '#f1f5f9', acento: '#38bdf8' },
  { nombre: 'Verde', fondo: '#f4faf5', texto: '#14301f', acento: '#2f855a' },
  { nombre: 'Vino', fondo: '#fff8f6', texto: '#3a1218', acento: '#9b2335' },
  { nombre: 'Pizarra', fondo: '#1f2937', texto: '#f9fafb', acento: '#fbbf24' }
]

const HEX = /^#[0-9a-f]{6}$/i
export const esHex = (v: unknown): v is string => typeof v === 'string' && HEX.test(v)

/** Acepta solo valores conocidos: lo que llega de la base de datos nunca se pinta sin validar. */
export const aspectoSeguro = (v: unknown): AspectoCarta => {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  return {
    fondo: esHex(o.fondo) ? o.fondo : ASPECTO_POR_DEFECTO.fondo,
    texto: esHex(o.texto) ? o.texto : ASPECTO_POR_DEFECTO.texto,
    acento: esHex(o.acento) ? o.acento : ASPECTO_POR_DEFECTO.acento,
    fuente: typeof o.fuente === 'string' && o.fuente in FUENTES ? o.fuente as Fuente : ASPECTO_POR_DEFECTO.fuente,
    portada: typeof o.portada === 'string' && /^https:\/\//.test(o.portada) ? o.portada : null
  }
}

const luz = (hex: string) => {
  const c = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!
}
/** Contraste WCAG entre dos colores (1 a 21). Para texto se recomienda 4,5 o más. */
export const contraste = (a: string, b: string) => {
  const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p) as [number, number]
  return (x + 0.05) / (y + 0.05)
}

export interface ProductoCarta {
  id: string, nombre: string, precio: number, imagen: string | null, agotado: boolean
  alergenos: string[], alergenosRevisado: boolean
  opciones: { grupo: string, opciones: { nombre: string, suplemento: number }[] }[]
}
export interface CartaPublica {
  nombre: string
  alergenosModo: 'bolitas' | 'bolitas_texto' | 'texto'
  aspecto: AspectoCarta
  categorias: { id: string, nombre: string, productos: ProductoCarta[] }[]
}
