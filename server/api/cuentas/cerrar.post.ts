import { cuentaSchema } from '~~/shared/schemas/servicio'
import { clienteAdmin, requerirMiembro } from '../../utils/supabase'

export default defineEventHandler(async (event) => {
  const cuerpo = cuentaSchema.parse(await readBody(event))
  const yo = await requerirMiembro(event, cuerpo.reabrir ? 'cuenta.reabrir' : 'cuenta.cerrar')
  const { error } = await clienteAdmin(event).rpc('cerrar_cuenta', {
    p_negocio: yo.negocio_id, p_cuenta: cuerpo.cuentaId, p_miembro: yo.id, p_reabrir: cuerpo.reabrir
  })
  if (error) throw createError({ statusCode: 409, statusMessage: error.message })
  return { ok: true }
})
