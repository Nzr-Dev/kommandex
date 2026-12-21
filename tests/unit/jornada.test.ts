import { describe, expect, it } from 'vitest'
import { nivelAvisoJornada, type HorarioLocal } from '../../shared/jornada'

// Diciembre de 2026: Madrid está en UTC+1. El 21 es lunes.
const local = (dia: number, h: number, m = 0) => Date.UTC(2026, 11, dia, h - 1, m)
const todos: HorarioLocal = Object.fromEntries(['1', '2', '3', '4', '5', '6', '7'].map(d => [d, [{ desde: '13:00', hasta: '16:00' }, { desde: '20:00', hasta: '02:00' }]]))
const base = { horario: todos, zona: 'Europe/Madrid', margenMin: 60, respaldoHoras: 18 }

describe('aviso de jornada sin cerrar', () => {
  it('no avisa durante el servicio ni en la franja de la noche', () => {
    expect(nivelAvisoJornada({ ...base, apertura: local(21, 12, 50), ahora: local(21, 15) })).toBe('ninguno')
    expect(nivelAvisoJornada({ ...base, apertura: local(21, 12, 50), ahora: local(22, 1, 30) })).toBe('ninguno')
  })
  it('un local que cierra de madrugada no recibe aviso a las 00:00', () => {
    expect(nivelAvisoJornada({ ...base, apertura: local(21, 12, 50), ahora: local(22, 0, 5) })).toBe('ninguno')
  })
  it('avisa con suavidad pasado el cierre más el margen', () => {
    expect(nivelAvisoJornada({ ...base, apertura: local(21, 12, 50), ahora: local(22, 2, 59) })).toBe('ninguno')
    expect(nivelAvisoJornada({ ...base, apertura: local(21, 12, 50), ahora: local(22, 3, 5) })).toBe('suave')
  })
  it('avisa con fuerza cuando ya empezó el servicio del día siguiente', () => {
    expect(nivelAvisoJornada({ ...base, apertura: local(21, 12, 50), ahora: local(22, 13, 0) })).toBe('fuerte')
  })
  it('sin horario usa las horas abiertas', () => {
    const s = { ...base, horario: null }
    expect(nivelAvisoJornada({ ...s, apertura: local(21, 12), ahora: local(22, 0) })).toBe('ninguno')
    expect(nivelAvisoJornada({ ...s, apertura: local(21, 12), ahora: local(22, 7) })).toBe('suave')
    expect(nivelAvisoJornada({ ...s, apertura: local(21, 12), ahora: local(23, 1) })).toBe('fuerte')
  })
  it('una apertura que no encaja con el horario cae al tiempo máximo', () => {
    expect(nivelAvisoJornada({ ...base, apertura: local(21, 6, 0), ahora: local(21, 9) })).toBe('ninguno')
  })
})
