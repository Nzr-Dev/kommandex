import { z } from 'zod'

export const codigoLocal = z.string().trim().toLowerCase().regex(/^[a-z0-9]{4,12}$/, 'De 4 a 12 letras o números')
export const usuario = z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{2,24}$/, 'De 2 a 24 caracteres: letras, números, . _ -')
export const pin = z.string().regex(/^\d{6}$/, 'El PIN son 6 números')

export const entrarEmpleadoSchema = z.object({ codigoLocal: codigoLocal, usuario, pin })

export const crearNegocioSchema = z.object({
  nombre: z.string().trim().min(2).max(60),
  apodo: z.string().trim().min(2).max(40)
})

export const crearEmpleadoSchema = z.object({
  usuario,
  apodo: z.string().trim().min(2).max(40),
  pin,
  rol: z.enum(['encargado', 'camarero', 'preparacion'])
})

export const cambiarPinSchema = z.object({ miembroId: z.string().uuid(), pin })

export type EntrarEmpleado = z.infer<typeof entrarEmpleadoSchema>
export type CrearEmpleado = z.infer<typeof crearEmpleadoSchema>
