import { clienteAdmin, requerirMiembro } from '../../utils/supabase'

// Estado de la jornada actual con el resumen en vivo (solo gestores).
export default defineEventHandler(async (event) => {
  const yo = await requerirMiembro(event, 'ventas.ver')
  const admin = clienteAdmin(event)
  const { data: jornada } = await admin.from('jornada').select('id, apertura').eq('negocio_id', yo.negocio_id).is('cierre', null).maybeSingle()
  const { count } = await admin.from('cuenta').select('id', { count: 'exact', head: true }).eq('negocio_id', yo.negocio_id).eq('estado', 'abierta')
  if (!jornada) return { jornada: null, resumen: null, abiertas: count ?? 0 }
  const { data: resumen, error } = await admin.rpc('calcular_resumen', { p_negocio: yo.negocio_id, p_jornada: jornada.id })
  if (error) throw createError({ statusCode: 500, statusMessage: error.message })
  return { jornada, resumen, abiertas: count ?? 0 }
})
