// Mesas juntas en una cuenta: misma letra y color en todas ellas (en el mapa y en la lista).
// Se numeran por la mesa de número más bajo de cada grupo, para que la letra no cambie según la vista.
export interface MarcaGrupo { letra: string, anillo: string, fondo: string }

const COLORES = [
  { anillo: 'ring-violet-500', fondo: 'bg-violet-600' },
  { anillo: 'ring-pink-500', fondo: 'bg-pink-600' },
  { anillo: 'ring-teal-500', fondo: 'bg-teal-600' },
  { anillo: 'ring-orange-500', fondo: 'bg-orange-600' }
] as const

export const marcasDeGrupos = (mesas: { numero: string, cuentaId: string | null }[]): Map<string, MarcaGrupo> => {
  const porCuenta = new Map<string, string[]>()
  for (const m of mesas) if (m.cuentaId) porCuenta.set(m.cuentaId, [...(porCuenta.get(m.cuentaId) ?? []), m.numero])
  const grupos = [...porCuenta.entries()].filter(([, n]) => n.length > 1)
    .map(([id, n]) => ({ id, primera: [...n].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }))[0]! }))
    .sort((a, b) => a.primera.localeCompare(b.primera, 'es', { numeric: true }))
  return new Map(grupos.map((g, k) => [g.id, { letra: String.fromCharCode(65 + (k % 26)), ...COLORES[k % COLORES.length]! }]))
}
