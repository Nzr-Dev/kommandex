import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { createHmac } from 'node:crypto'
import type { H3Event } from 'h3'
import { puede, type Permiso, type Rol } from '~~/shared/permisos'

/** Cliente con clave de servicio: salta RLS. Solo servidor, nunca al navegador. */
export const clienteAdmin = (event: H3Event): SupabaseClient => {
  const c = useRuntimeConfig(event)
  if (!c.public.supabaseUrl || !c.supabaseServiceKey) {
    throw createError({ statusCode: 500, statusMessage: 'Supabase no está configurado' })
  }
  return createClient(c.public.supabaseUrl, c.supabaseServiceKey, { auth: { persistSession: false } })
}

export const clienteAnon = (event: H3Event): SupabaseClient => {
  const c = useRuntimeConfig(event)
  return createClient(c.public.supabaseUrl, c.public.supabaseAnonKey, { auth: { persistSession: false } })
}

/** Los empleados no tienen correo real: se les genera uno interno que nunca se usa. */
export const correoInterno = (codigoLocal: string, usuario: string) => `${usuario}@${codigoLocal}.kommandex.invalid`

/** La contraseña de Supabase es un HMAC del PIN con un secreto del servidor, no el PIN. */
export const claveDePin = (event: H3Event, codigoLocal: string, usuario: string, pin: string) => {
  const { pinSecret } = useRuntimeConfig(event)
  if (!pinSecret) throw createError({ statusCode: 500, statusMessage: 'Falta NUXT_PIN_SECRET' })
  return createHmac('sha256', pinSecret).update(`${codigoLocal}|${usuario}|${pin}`).digest('hex')
}

export type Nivel = 'total' | 'compartido' | 'ninguno'

/** Nivel de acceso del miembro a una cuenta según el modo de mesas (decidido en la base de datos). */
export const nivelCuenta = async (admin: SupabaseClient, miembroId: string, cuentaId: string): Promise<Nivel> => {
  const { data } = await admin.rpc('nivel_cuenta', { p_miembro: miembroId, p_cuenta: cuentaId })
  return (data as Nivel | null) ?? 'ninguno'
}
export const nivelMesa = async (admin: SupabaseClient, miembroId: string, mesaId: string): Promise<Nivel> => {
  const { data } = await admin.rpc('nivel_mesa', { p_miembro: miembroId, p_mesa: mesaId })
  return (data as Nivel | null) ?? 'ninguno'
}
export const sinAcceso = () => createError({ statusCode: 403, statusMessage: 'No tienes acceso a esta mesa' })

const HORAS_DEMO_ACTIVIDAD = 4
/** Renueva la caducidad de la demo. No toca ningún negocio que no sea una demo. */
const renovarSiEsDemo = async (admin: SupabaseClient, negocioId: string) => {
  try {
    await admin.from('negocio')
      .update({ demo_expira_en: new Date(Date.now() + HORAS_DEMO_ACTIVIDAD * 3_600_000).toISOString() })
      .eq('id', negocioId).eq('es_demo', true)
  } catch { /* renovar es un extra: nunca debe romper la petición */ }
}

export interface Miembro {
  id: string
  negocio_id: string
  usuario: string
  apodo: string
  rol: Rol
  activo: boolean
}

/** Valida el token Bearer y devuelve el miembro activo; opcionalmente exige un permiso. */
export const requerirMiembro = async (event: H3Event, permiso?: Permiso): Promise<Miembro> => {
  const token = getHeader(event, 'authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) throw createError({ statusCode: 401, statusMessage: 'Sesión requerida' })
  const admin = clienteAdmin(event)
  const { data: usuario } = await admin.auth.getUser(token)
  if (!usuario.user) throw createError({ statusCode: 401, statusMessage: 'Sesión no válida' })
  const { data: miembro } = await admin.from('miembro').select('*').eq('id', usuario.user.id).eq('activo', true).maybeSingle()
  if (!miembro) throw createError({ statusCode: 403, statusMessage: 'Sin acceso a ningún negocio' })
  if (permiso && !puede(miembro.rol, permiso)) throw createError({ statusCode: 403, statusMessage: 'Permiso insuficiente' })
  // Solo en una demo: cada actividad renueva su caducidad. Un negocio real no caduca nunca.
  await renovarSiEsDemo(admin, miembro.negocio_id)
  return miembro as Miembro
}
