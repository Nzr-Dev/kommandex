// Fases de color según el tiempo de preparación del área (U):
// neutro hasta el 100 %, verde hasta el 125 %, amarillo hasta el 150 % y rojo a partir de ahí.
export type FaseTiempo = 'neutro' | 'verde' | 'amarillo' | 'rojo'

export const faseTiempo = (minutos: number, tiempoPrep: number | null | undefined): FaseTiempo => {
  if (!tiempoPrep || tiempoPrep <= 0) return 'neutro'
  const r = minutos / tiempoPrep
  if (r < 1) return 'neutro'
  if (r < 1.25) return 'verde'
  if (r < 1.5) return 'amarillo'
  return 'rojo'
}
