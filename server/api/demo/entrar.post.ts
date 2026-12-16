import { z } from 'zod'
import { COOKIE_DEMO, demoDelVisitante, HORAS_DEMO, PERFILES_DEMO, PIN_DEMO, USUARIOS_DEMO } from '../../utils/demo'
import { claveDePin, clienteAdmin, clienteAnon, correoInterno } from '../../utils/supabase'

const esquema = z.object({ perfil: z.enum(PERFILES_DEMO), codigo: z.string().max(20).optional() })

// Cada visitante abre su propia demo. Con un código se abre la de otra persona o la de otro dispositivo.
export default defineEventHandler(async (event) => {
  const { perfil, codigo: pedido } = esquema.parse(await readBody(event))
  const admin = clienteAdmin(event)
  const demo = await demoDelVisitante(event, admin, pedido?.trim() || undefined)
  const u = USUARIOS_DEMO[perfil]
  const { data, error } = await clienteAnon(event).auth.signInWithPassword({
    email: correoInterno(demo.codigo, u.usuario),
    password: claveDePin(event, demo.codigo, u.usuario, PIN_DEMO)
  })
  if (error || !data.session) throw createError({ statusCode: 500, statusMessage: 'No se pudo abrir la demo' })
  setCookie(event, COOKIE_DEMO, demo.codigo, {
    httpOnly: true, sameSite: 'lax', secure: !import.meta.dev, path: '/', maxAge: HORAS_DEMO * 3600
  })
  return { access_token: data.session.access_token, refresh_token: data.session.refresh_token, codigo: demo.codigo }
})
