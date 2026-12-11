/** CSV con separador «;» y BOM, para que Excel en español lo abra bien. */
export const aCsv = (filas: (string | number)[][]): string =>
  '﻿' + filas.map(f => f.map((c) => {
    const t = typeof c === 'number' ? String(c).replace('.', ',') : c
    return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
  }).join(';')).join('\r\n')

export const descargar = (nombre: string, contenido: string, tipo = 'text/csv;charset=utf-8') => {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }))
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  a.click()
  URL.revokeObjectURL(url)
}

export const euros = (n: number | string) => `${Number(n).toFixed(2)} €`
export const fechaCorta = (iso: string) => new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' })
export const horaCorta = (iso: string) => new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
