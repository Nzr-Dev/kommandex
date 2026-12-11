import { mesasCuentaSchema } from '~~/shared/schemas/servicio'
import { clienteAdmin, nivelCuenta, nivelMesa, requerirMiembro, sinAcceso } from '../../utils/supabase'

// Juntar mesas, separarlas y mover la cuenta a otra mesa.
export default defineEventHandler(async (event) => {
  const yo = await requerirMiembro(event, 'mesas.juntar')
  const c = mesasCuentaSchema.parse(await readBody(event))
  const admin = clienteAdmin(event)

  const nivel = await nivelCuenta(admin, yo.id, c.cuentaId)
  if (nivel === 'ninguno') throw sinAcceso()
  if (nivel === 'compartido') {
    const { data: cuenta } = await admin.from('cuenta').select('creada_por').eq('id', c.cuentaId).maybeSingle()
    if (cuenta?.creada_por !== yo.id) throw createError({ statusCode: 403, statusMessage: 'En este modo solo mueves tus cuentas' })
  }
  const nueva = c.accion === 'juntar' ? c.mesaId : c.accion === 'mover' ? c.destinoId : null
  if (nueva && await nivelMesa(admin, yo.id, nueva) === 'ninguno') throw sinAcceso()

  const { error } = await admin.rpc('cambiar_mesas_cuenta', {
    p_negocio: yo.negocio_id, p_cuenta: c.cuentaId, p_miembro: yo.id, p_accion: c.accion, p_mesa: c.mesaId, p_destino: c.destinoId ?? null
  })
  if (error) {
    const ocupada = error.code === '23505'
    throw createError({ statusCode: 409, statusMessage: ocupada ? 'Esa mesa ya tiene una cuenta abierta' : error.message })
  }
  return { ok: true }
})
