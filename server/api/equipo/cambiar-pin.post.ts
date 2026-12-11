import { cambiarPinSchema } from '~~/shared/schemas/acceso'
import { prohibirEnDemo } from '../../utils/demo'
import { claveDePin, clienteAdmin, requerirMiembro } from '../../utils/supabase'

export default defineEventHandler(async (event) => {
  const yo = await requerirMiembro(event, 'equipo.gestionar')
  const { miembroId, pin } = cambiarPinSchema.parse(await readBody(event))
  const admin = clienteAdmin(event)
  await prohibirEnDemo(admin, yo.negocio_id)

  const { data: m } = await admin.from('miembro').select('usuario, negocio_id, rol').eq('id', miembroId).maybeSingle()
  if (!m || m.negocio_id !== yo.negocio_id || m.rol === 'administrador') {
    throw createError({ statusCode: 404, statusMessage: 'Empleado no encontrado' })
  }
  const { data: negocio } = await admin.from('negocio').select('codigo_local').eq('id', yo.negocio_id).single()
  const { error } = await admin.auth.admin.updateUserById(miembroId, {
    password: claveDePin(event, negocio!.codigo_local, m.usuario, pin)
  })
  if (error) throw createError({ statusCode: 500, statusMessage: error.message })
  return { ok: true }
})
