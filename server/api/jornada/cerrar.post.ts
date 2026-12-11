import { clienteAdmin, requerirMiembro } from '../../utils/supabase'

// Cierre manual. No cierra las mesas abiertas: pasan a la jornada siguiente.
export default defineEventHandler(async (event) => {
  const yo = await requerirMiembro(event, 'jornada.cerrar')
  const admin = clienteAdmin(event)
  const { data: jornada } = await admin.from('jornada').select('id').eq('negocio_id', yo.negocio_id).is('cierre', null).maybeSingle()
  if (!jornada) throw createError({ statusCode: 409, statusMessage: 'No hay ninguna jornada abierta' })
  const { data, error } = await admin.rpc('cerrar_jornada', { p_negocio: yo.negocio_id, p_jornada: jornada.id, p_miembro: yo.id })
  if (error) throw createError({ statusCode: 409, statusMessage: error.message })
  return data
})
