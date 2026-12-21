import { puede } from '~~/shared/permisos'
import { resolverTardiaSchema } from '~~/shared/schemas/servicio'
import { clienteAdmin, requerirMiembro } from '../../utils/supabase'

// Preparación confirma qué hacer con una comanda que llegó tarde (se tomó sin conexión):
// «ya se hizo antes» (queda servida) o «preparar» (sigue su curso normal).
export default defineEventHandler(async (event) => {
  const yo = await requerirMiembro(event)
  const { lineaIds, accion } = resolverTardiaSchema.parse(await readBody(event))
  if (!puede(yo.rol, 'pantalla.ver')) throw createError({ statusCode: 403, statusMessage: 'Sin permiso' })
  const admin = clienteAdmin(event)

  const { data: lineas } = await admin.from('linea').select('id, area_id').in('id', lineaIds).eq('negocio_id', yo.negocio_id)
  if (!lineas?.length) throw createError({ statusCode: 404, statusMessage: 'Líneas no encontradas' })
  if (yo.rol === 'preparacion') {
    const { data } = await admin.from('miembro_area').select('area_id').eq('miembro_id', yo.id)
    const mias = (data ?? []).map(a => a.area_id)
    if (lineas.some(l => !mias.includes(l.area_id ?? ''))) throw createError({ statusCode: 403, statusMessage: 'Esta línea no es de tu área' })
  }
  const { data, error } = await admin.rpc('resolver_tardia', {
    p_negocio: yo.negocio_id, p_lineas: lineas.map(l => l.id), p_accion: accion, p_miembro: yo.id
  })
  if (error) throw createError({ statusCode: 409, statusMessage: error.message })
  return { cambiadas: data as number }
})
