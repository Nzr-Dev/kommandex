import { describe, expect, it } from 'vitest'
import { PERMISOS, puede, inicioDeRol } from '../../shared/permisos'
import { entrarEmpleadoSchema } from '../../shared/schemas/acceso'

describe('permisos', () => {
  it('el administrador lo puede todo', () => {
    for (const p of PERMISOS) expect(puede('administrador', p)).toBe(true)
  })
  it('preparación solo ve su pantalla', () => {
    expect(puede('preparacion', 'pantalla.ver')).toBe(true)
    expect(puede('preparacion', 'comanda.crear')).toBe(false)
  })
  it('un camarero no gestiona equipo ni carta', () => {
    expect(puede('camarero', 'equipo.gestionar')).toBe(false)
    expect(puede('camarero', 'carta.editar')).toBe(false)
  })
  it('sin rol no hay permisos', () => {
    expect(puede(null, 'comanda.crear')).toBe(false)
  })
  it('cada rol tiene su página de inicio', () => {
    expect(inicioDeRol('camarero')).toBe('/sala')
    expect(inicioDeRol('preparacion')).toBe('/pantalla')
  })
})

describe('acceso de empleados', () => {
  it('normaliza código y usuario', () => {
    const r = entrarEmpleadoSchema.parse({ codigoLocal: ' BarUno ', usuario: 'Ana', pin: '123456' })
    expect(r).toEqual({ codigoLocal: 'baruno', usuario: 'ana', pin: '123456' })
  })
  it('rechaza PIN que no son 6 números', () => {
    expect(entrarEmpleadoSchema.safeParse({ codigoLocal: 'baruno', usuario: 'ana', pin: '12ab56' }).success).toBe(false)
  })
})
