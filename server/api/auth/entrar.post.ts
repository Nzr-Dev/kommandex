import { entrarEmpleadoSchema } from '~~/shared/schemas/acceso'
import { claveDePin, clienteAdmin, clienteAnon, correoInterno } from '../../utils/supabase'

const MAX_FALLOS = 5
const BLOQUEO_MIN = 15
const fallo = () => createError({ statusCode: 401, statusMessage: 'Código, usuario o PIN incorrectos' })

export default defineEventHandler(async (event) => {
  const { codigoLocal, usuario, pin } = entrarEmpleadoSchema.parse(await readBody(event))
  const admin = clienteAdmin(event)
  const clave = `${codigoLocal}|${usuario}`

  const { data: intento } = await admin.from('intento_login').select('*').eq('clave', clave).maybeSingle()
  if (intento?.bloqueado_hasta && new Date(intento.bloqueado_hasta) > new Date()) {
    throw createError({ statusCode: 429, statusMessage: 'Demasiados intentos. Prueba más tarde.' })
  }

  const { data, error } = await clienteAnon(event).auth.signInWithPassword({
    email: correoInterno(codigoLocal, usuario),
    password: claveDePin(event, codigoLocal, usuario, pin)
  })

  if (error || !data.session) {
    const fallos = (intento?.fallos ?? 0) + 1
    await admin.from('intento_login').upsert({
      clave, fallos: fallos >= MAX_FALLOS ? 0 : fallos,
      bloqueado_hasta: fallos >= MAX_FALLOS ? new Date(Date.now() + BLOQUEO_MIN * 60_000).toISOString() : null,
      actualizado_en: new Date().toISOString()
    })
    throw fallo()
  }

  const { data: miembro } = await admin.from('miembro').select('activo').eq('id', data.user.id).maybeSingle()
  if (!miembro?.activo) throw fallo()

  await admin.from('intento_login').delete().eq('clave', clave)
  return { access_token: data.session.access_token, refresh_token: data.session.refresh_token }
})
