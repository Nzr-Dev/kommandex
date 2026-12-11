import { cuentaSchema } from '~~/shared/schemas/servicio'
import { clienteAdmin, nivelCuenta, requerirMiembro, sinAcceso } from '../../utils/supabase'

export default defineEventHandler(async (event) => {
  const cuerpo = cuentaSchema.parse(await readBody(event))
  const yo = await requerirMiembro(event, cuerpo.reabrir ? 'cuenta.reabrir' : 'cuenta.cerrar')
  const admin = clienteAdmin(event)
  const nivel = await nivelCuenta(admin, yo.id, cuerpo.cuentaId)
  if (nivel === 'ninguno') throw sinAcceso()
  if (nivel === 'compartido') {
    const { data: cuenta } = await admin.from('cuenta').select('creada_por').eq('id', cuerpo.cuentaId).maybeSingle()
    if (cuenta?.creada_por !== yo.id) throw createError({ statusCode: 403, statusMessage: 'En este modo solo cierras tus cuentas' })
  }
  const { error } = await admin.rpc('cerrar_cuenta', {
    p_negocio: yo.negocio_id, p_cuenta: cuerpo.cuentaId, p_miembro: yo.id, p_reabrir: cuerpo.reabrir
  })
  if (error) throw createError({ statusCode: 409, statusMessage: error.message })
  return { ok: true }
})
