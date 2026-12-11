import { z } from 'zod'
import { asegurarDemo, CODIGO_DEMO, PIN_DEMO, USUARIOS_DEMO } from '../../utils/demo'
import { claveDePin, clienteAdmin, clienteAnon, correoInterno } from '../../utils/supabase'

const esquema = z.object({ rol: z.enum(['administrador', 'encargado', 'camarero', 'preparacion']) })

export default defineEventHandler(async (event) => {
  const { rol } = esquema.parse(await readBody(event))
  const admin = clienteAdmin(event)
  await asegurarDemo(event, admin)
  const u = USUARIOS_DEMO[rol]
  const { data, error } = await clienteAnon(event).auth.signInWithPassword({
    email: correoInterno(CODIGO_DEMO, u.usuario),
    password: claveDePin(event, CODIGO_DEMO, u.usuario, PIN_DEMO)
  })
  if (error || !data.session) throw createError({ statusCode: 500, statusMessage: 'No se pudo abrir la demo' })
  return { access_token: data.session.access_token, refresh_token: data.session.refresh_token }
})
