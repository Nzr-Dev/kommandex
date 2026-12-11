import { describe, expect, it } from 'vitest'
import { enviarComandaSchema, cambiarEstadoSchema } from '../../shared/schemas/servicio'

const uuid = '123e4567-e89b-42d3-a456-426614174000'

describe('enviar comanda', () => {
  const linea = { productoId: uuid, cantidad: 2 }
  it('acepta una comanda con mesa y clave', () => {
    const r = enviarComandaSchema.parse({ mesaIds: [uuid], claveUnica: 'abcdefgh-1', lineas: [linea] })
    expect(r.lineas[0]?.pase).toBe(1)
    expect(r.lineas[0]?.opcionIds).toEqual([])
  })
  it('exige mesa o cuenta', () => {
    expect(enviarComandaSchema.safeParse({ claveUnica: 'abcdefgh-1', lineas: [linea] }).success).toBe(false)
  })
  it('rechaza comandas vacías y cantidades absurdas', () => {
    expect(enviarComandaSchema.safeParse({ mesaIds: [uuid], claveUnica: 'abcdefgh-1', lineas: [] }).success).toBe(false)
    expect(enviarComandaSchema.safeParse({ mesaIds: [uuid], claveUnica: 'abcdefgh-1', lineas: [{ ...linea, cantidad: 0 }] }).success).toBe(false)
  })
  it('exige una clave de idempotencia razonable', () => {
    expect(enviarComandaSchema.safeParse({ mesaIds: [uuid], claveUnica: 'corta', lineas: [linea] }).success).toBe(false)
  })
})

describe('cambiar estado', () => {
  it('solo admite estados conocidos', () => {
    expect(cambiarEstadoSchema.safeParse({ lineaId: uuid, estado: 'lista' }).success).toBe(true)
    expect(cambiarEstadoSchema.safeParse({ lineaId: uuid, estado: 'borrada' }).success).toBe(false)
  })
})
