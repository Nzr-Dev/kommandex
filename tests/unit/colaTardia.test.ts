import { describe, expect, it } from 'vitest'
import { cuerpoParaEnviar, hayRepetidas, minutosGuardada, siguientePaso } from '../../shared/cola'

const MIN = 60_000
describe('cola sin conexión', () => {
  it('una comanda reciente se envía sola', () => {
    expect(siguientePaso(0, 3 * MIN, 10)).toBe('enviar_ahora')
  })
  it('una comanda antigua espera a que alguien decida y nunca se descarta sola', () => {
    expect(siguientePaso(0, 10 * MIN, 10)).toBe('esperar_decision')
    expect(siguientePaso(0, 600 * MIN, 10)).toBe('esperar_decision')
  })
  it('una vez decidida, se envía aunque sea antigua', () => {
    expect(siguientePaso(0, 600 * MIN, 10, 'enviar')).toBe('enviar_ahora')
    expect(siguientePaso(0, 600 * MIN, 10, 'registrar')).toBe('enviar_ahora')
  })
  it('el umbral es configurable', () => {
    expect(siguientePaso(0, 12 * MIN, 15)).toBe('enviar_ahora')
    expect(siguientePaso(0, 15 * MIN, 15)).toBe('esperar_decision')
  })
  it('cuenta los minutos guardada sin salir negativos', () => {
    expect(minutosGuardada(0, 125 * MIN)).toBe(125)
    expect(minutosGuardada(5 * MIN, 0)).toBe(0)
  })
  it('el cuerpo conserva la hora real y marca lo decidido', () => {
    const t = Date.UTC(2026, 11, 20, 14, 0, 0)
    expect(cuerpoParaEnviar({ a: 1 }, t, 'enviar')).toMatchObject({ a: 1, tomadaEn: '2026-12-20T14:00:00.000Z', tardia: true, soloRegistrar: false })
    expect(cuerpoParaEnviar({ a: 1 }, t, 'registrar')).toMatchObject({ tardia: false, soloRegistrar: true })
    expect(cuerpoParaEnviar({ a: 1 }, t)).toMatchObject({ tardia: false, soloRegistrar: false })
  })
  it('avisa de productos repetidos recientes en la misma mesa', () => {
    const ahora = 100 * MIN
    const existentes = [{ productoId: 'p1', cantidad: 2, creada: 90 * MIN }, { productoId: 'p2', cantidad: 1, creada: 10 * MIN }]
    expect(hayRepetidas([{ productoId: 'p1', cantidad: 2 }, { productoId: 'p2', cantidad: 1 }, { productoId: 'p3', cantidad: 1 }], existentes, ahora)).toEqual(['p1'])
    expect(hayRepetidas([{ productoId: 'p1', cantidad: 3 }], existentes, ahora)).toEqual([])
  })
})
