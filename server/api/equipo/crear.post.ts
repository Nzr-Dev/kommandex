import { crearEmpleadoSchema } from '~~/shared/schemas/acceso'
import { prohibirEnDemo } from '../../utils/demo'
import { claveDePin, clienteAdmin, correoInterno, requerirMiembro } from '../../utils/supabase'

export default defineEventHandler(async (event) => {
  const yo = await requerirMiembro(event, 'equipo.gestionar')
  const cuerpo = crearEmpleadoSchema.parse(await readBody(event))
  const admin = clienteAdmin(event)
  await prohibirEnDemo(admin, yo.negocio_id)

  const { data: negocio } = await admin.from('negocio').select('codigo_local').eq('id', yo.negocio_id).single()
  if (!negocio) throw createError({ statusCode: 404, statusMessage: 'Negocio no encontrado' })

  const { data: existe } = await admin.from('miembro').select('id').eq('negocio_id', yo.negocio_id).eq('usuario', cuerpo.usuario).maybeSingle()
  if (existe) throw createError({ statusCode: 409, statusMessage: 'Ese usuario ya existe en el local' })

  const { data: creado, error } = await admin.auth.admin.createUser({
    email: correoInterno(negocio.codigo_local, cuerpo.usuario),
    password: claveDePin(event, negocio.codigo_local, cuerpo.usuario, cuerpo.pin),
    email_confirm: true
  })
  if (error || !creado.user) throw createError({ statusCode: 500, statusMessage: error?.message ?? 'No se pudo crear el usuario' })

  const { error: e2 } = await admin.from('miembro').insert({
    id: creado.user.id, negocio_id: yo.negocio_id, usuario: cuerpo.usuario, apodo: cuerpo.apodo, rol: cuerpo.rol
  })
  if (e2) {
    await admin.auth.admin.deleteUser(creado.user.id)
    throw createError({ statusCode: 500, statusMessage: e2.message })
  }
  return { id: creado.user.id }
})
