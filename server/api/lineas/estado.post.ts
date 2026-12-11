import { puede } from '~~/shared/permisos'
import { cambiarEstadoSchema } from '~~/shared/schemas/servicio'
import { clienteAdmin, requerirMiembro } from '../../utils/supabase'

const prohibido = (m: string) => createError({ statusCode: 403, statusMessage: m })

export default defineEventHandler(async (event) => {
  const yo = await requerirMiembro(event)
  const { lineaId, estado, motivo } = cambiarEstadoSchema.parse(await readBody(event))
  const admin = clienteAdmin(event)

  const { data: linea } = await admin.from('linea').select('id, estado, area_id, autor_id, negocio_id').eq('id', lineaId).eq('negocio_id', yo.negocio_id).maybeSingle()
  if (!linea) throw createError({ statusCode: 404, statusMessage: 'Línea no encontrada' })

  if (estado === 'en_preparacion' || estado === 'lista') {
    // Preparación: solo las áreas que tiene asignadas. Encargado y administrador, todas.
    if (!puede(yo.rol, 'pantalla.ver')) throw prohibido('Sin permiso')
    if (yo.rol === 'preparacion') {
      const { data: a } = await admin.from('miembro_area').select('area_id').eq('miembro_id', yo.id).eq('area_id', linea.area_id ?? '').maybeSingle()
      if (!a) throw prohibido('Esta línea no es de tu área')
    }
  } else if (estado === 'pendiente' || estado === 'servida') {
    if (!puede(yo.rol, 'comanda.crear')) throw prohibido('Sin permiso') // marchar y servir
  } else if (estado === 'anulada') {
    const esAutorSinEmpezar = linea.autor_id === yo.id && ['pendiente', 'retenida'].includes(linea.estado)
    if (!puede(yo.rol, 'linea.anular') && !(puede(yo.rol, 'comanda.crear') && esAutorSinEmpezar)) {
      throw prohibido('No puedes anular esta línea')
    }
    if (!motivo) throw createError({ statusCode: 400, statusMessage: 'Anular exige un motivo' })
  } else {
    throw prohibido('Estado no permitido')
  }

  const { error } = await admin.rpc('cambiar_estado_linea', {
    p_negocio: yo.negocio_id, p_linea: lineaId, p_estado: estado, p_miembro: yo.id, p_motivo: motivo ?? null
  })
  if (error) throw createError({ statusCode: 409, statusMessage: error.message })
  return { ok: true }
})
