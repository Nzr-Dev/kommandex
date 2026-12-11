import { describe, expect, it } from 'vitest'
import { aCsv } from '../../app/utils/csv'

describe('aCsv', () => {
  it('usa «;», coma decimal y BOM para Excel en español', () => {
    const t = aCsv([['Producto', 'Importe'], ['Caña', 2.5]])
    expect(t.startsWith('﻿')).toBe(true)
    expect(t).toContain('Caña;2,5')
  })
  it('entrecomilla lo que contiene separadores o comillas', () => {
    expect(aCsv([['a;b', 'dice "hola"']])).toContain('"a;b";"dice ""hola"""')
  })
})
