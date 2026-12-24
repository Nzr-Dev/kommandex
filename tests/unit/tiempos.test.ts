import { describe, expect, it } from 'vitest'
import { faseTiempo } from '../../shared/tiempos'

describe('faseTiempo', () => {
  it('sin tiempo configurado siempre es neutro', () => {
    expect(faseTiempo(90, null)).toBe('neutro')
    expect(faseTiempo(90, 0)).toBe('neutro')
  })
  it('recorre las cuatro fases con un tiempo de 20 min', () => {
    expect(faseTiempo(0, 20)).toBe('neutro')
    expect(faseTiempo(19, 20)).toBe('neutro')
    expect(faseTiempo(20, 20)).toBe('verde')
    expect(faseTiempo(24, 20)).toBe('verde')
    expect(faseTiempo(25, 20)).toBe('amarillo')
    expect(faseTiempo(29, 20)).toBe('amarillo')
    expect(faseTiempo(30, 20)).toBe('rojo')
    expect(faseTiempo(60, 20)).toBe('rojo')
  })
})
