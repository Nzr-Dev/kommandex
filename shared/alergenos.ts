// Los 14 alérgenos de declaración obligatoria. El catálogo vive aquí: cliente, servidor y carta pública lo comparten.
// Cada uno es una bolita de color con un icono blanco (como en las cartas de hostelería).
export interface Alergeno { id: string, nombre: string, color: string, icono: string | null, texto?: string }

export const ALERGENOS: readonly Alergeno[] = [
  { id: 'gluten', nombre: 'Gluten', color: '#b45309', icono: 'i-lucide-wheat' },
  { id: 'crustaceos', nombre: 'Crustáceos', color: '#dc2626', icono: 'i-lucide-shrimp' },
  { id: 'huevos', nombre: 'Huevos', color: '#d97706', icono: 'i-lucide-egg' },
  { id: 'pescado', nombre: 'Pescado', color: '#0284c7', icono: 'i-lucide-fish' },
  { id: 'cacahuetes', nombre: 'Cacahuetes', color: '#7c2d12', icono: 'i-lucide-bean' },
  { id: 'soja', nombre: 'Soja', color: '#4d7c0f', icono: 'i-lucide-sprout' },
  { id: 'lacteos', nombre: 'Lácteos', color: '#2563eb', icono: 'i-lucide-milk' },
  { id: 'frutos_cascara', nombre: 'Frutos de cáscara', color: '#6d28d9', icono: 'i-lucide-nut' },
  { id: 'apio', nombre: 'Apio', color: '#15803d', icono: 'i-lucide-leafy-green' },
  { id: 'mostaza', nombre: 'Mostaza', color: '#a16207', icono: 'i-lucide-droplet' },
  { id: 'sesamo', nombre: 'Sésamo', color: '#be185d', icono: 'i-lucide-cookie' },
  { id: 'sulfitos', nombre: 'Sulfitos', color: '#475569', icono: null, texto: 'SO₂' },
  { id: 'altramuces', nombre: 'Altramuces', color: '#0f766e', icono: 'i-lucide-flower-2' },
  { id: 'moluscos', nombre: 'Moluscos', color: '#0e7490', icono: 'i-lucide-shell' }
]

export const ALERGENO_IDS = ALERGENOS.map(a => a.id)
export const alergenoPorId = (id: string) => ALERGENOS.find(a => a.id === id)

export type ModoAlergenos = 'bolitas' | 'bolitas_texto' | 'texto'
export const MODOS_ALERGENOS: { valor: ModoAlergenos, etiqueta: string }[] = [
  { valor: 'bolitas_texto', etiqueta: 'Bolitas con el nombre' },
  { valor: 'bolitas', etiqueta: 'Solo bolitas (con leyenda al final)' },
  { valor: 'texto', etiqueta: 'Solo texto' }
]
