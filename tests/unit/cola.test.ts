import { describe, expect, it, vi } from 'vitest'

vi.stubGlobal('useNuxtApp', () => ({}))
vi.stubGlobal('useSesionStore', () => ({}))
vi.stubGlobal('useState', <T>(_: string, init: () => T) => ({ value: init() }))

describe('esErrorDeRed', () => {
  it('distingue un fallo de red de una respuesta del servidor', async () => {
    const { esErrorDeRed } = await import('../../app/composables/useColaEnvios')
    expect(esErrorDeRed(new TypeError('Failed to fetch'))).toBe(true)
    expect(esErrorDeRed({ statusCode: 409, statusMessage: 'Mesa ocupada' })).toBe(false)
    expect(esErrorDeRed({ statusCode: 500 })).toBe(false)
  })
})
