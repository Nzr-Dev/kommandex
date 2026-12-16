import { z } from 'zod'

export const ESTADOS_LINEA = ['pendiente', 'retenida', 'en_preparacion', 'lista', 'servida', 'anulada'] as const
export type EstadoLinea = (typeof ESTADOS_LINEA)[number]

export const lineaNuevaSchema = z.object({
  productoId: z.string().uuid(),
  cantidad: z.number().int().min(1).max(99),
  nota: z.string().trim().max(200).optional(),
  pase: z.number().int().min(1).max(9).default(1),
  opcionIds: z.array(z.string().uuid()).max(20).default([]),
  urgente: z.boolean().default(false),
  alergia: z.boolean().default(false),
  alergiaTexto: z.string().trim().max(120).optional()
})

export const enviarComandaSchema = z.object({
  cuentaId: z.string().uuid().optional(),
  mesaIds: z.array(z.string().uuid()).max(12).optional(),
  etiqueta: z.string().trim().max(40).optional(),
  comensales: z.number().int().min(1).max(99).optional(),
  claveUnica: z.string().min(8).max(80),
  lineas: z.array(lineaNuevaSchema).min(1).max(60)
}).refine(d => d.cuentaId || (d.mesaIds && d.mesaIds.length), { message: 'Falta la mesa o la cuenta' })

export const cambiarEstadoSchema = z.object({
  lineaId: z.string().uuid(),
  estado: z.enum(ESTADOS_LINEA),
  motivo: z.string().trim().max(200).optional()
})

export const urgenteSchema = z.object({
  lineaIds: z.array(z.string().uuid()).min(1).max(60),
  urgente: z.boolean()
})

export const cuentaSchema = z.object({ cuentaId: z.string().uuid(), reabrir: z.boolean().default(false) })

export const mesasCuentaSchema = z.object({
  cuentaId: z.string().uuid(),
  accion: z.enum(['juntar', 'separar', 'mover']),
  mesaId: z.string().uuid(),
  destinoId: z.string().uuid().optional()
}).refine(d => d.accion !== 'mover' || d.destinoId, { message: 'Falta la mesa de destino' })

export type LineaNueva = z.infer<typeof lineaNuevaSchema>
export type EnviarComanda = z.infer<typeof enviarComandaSchema>
