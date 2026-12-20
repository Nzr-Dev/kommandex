import { crearNegocioSchema } from '~~/shared/schemas/acceso'
import { clienteAdmin } from '../../utils/supabase'

// Tras confirmar el correo, el administrador crea su negocio.
const metadato = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 80) : null)
const generarCodigo = () => Math.random().toString(36).slice(2, 8)

export default defineEventHandler(async (event) => {
  const token = getHeader(event, 'authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) throw createError({ statusCode: 401, statusMessage: 'Sesión requerida' })
  const admin = clienteAdmin(event)
  const { data } = await admin.auth.getUser(token)
  if (!data.user?.email_confirmed_at) throw createError({ statusCode: 403, statusMessage: 'Confirma tu correo primero' })

  const { data: yaTiene } = await admin.from('miembro').select('id').eq('id', data.user.id).maybeSingle()
  if (yaTiene) throw createError({ statusCode: 409, statusMessage: 'Ya tienes un negocio' })

  const cuerpo = crearNegocioSchema.parse(await readBody(event))
  for (let i = 0; i < 5; i++) {
    const { data: negocio, error } = await admin.from('negocio')
      .insert({ nombre: cuerpo.nombre, codigo_local: generarCodigo() }).select().single()
    if (error?.code === '23505') continue // código repetido: reintentar
    if (error) throw createError({ statusCode: 500, statusMessage: error.message })
    const { error: e2 } = await admin.from('miembro').insert({
      id: data.user.id, negocio_id: negocio.id, usuario: 'admin', apodo: cuerpo.apodo, rol: 'administrador',
      nombre: metadato(data.user.user_metadata?.nombre), apellidos: metadato(data.user.user_metadata?.apellidos)
    })
    if (e2) {
      await admin.from('negocio').delete().eq('id', negocio.id)
      throw createError({ statusCode: 500, statusMessage: e2.message })
    }
    return { negocioId: negocio.id, codigoLocal: negocio.codigo_local }
  }
  throw createError({ statusCode: 500, statusMessage: 'No se pudo generar el código de local' })
})
