import { asegurarDemo } from '../../utils/demo'
import { clienteAdmin } from '../../utils/supabase'

// Tarea diaria de Vercel: mantiene activo el proyecto de Supabase (el plan gratuito se pausa
// por inactividad) y repite el cierre automático por si pg_cron no estuviera activo.
export default defineEventHandler(async (event) => {
  const { cronSecret } = useRuntimeConfig(event)
  // Vercel envía el valor de la variable CRON_SECRET en la cabecera Authorization
  const secreto = cronSecret || process.env.CRON_SECRET
  if (!secreto || getHeader(event, 'authorization') !== `Bearer ${secreto}`) {
    throw createError({ statusCode: 401, statusMessage: 'No autorizado' })
  }
  const admin = clienteAdmin(event)
  const { error } = await admin.from('negocio').select('id', { head: true, count: 'exact' })
  if (error) throw createError({ statusCode: 500, statusMessage: error.message })
  const { data } = await admin.rpc('cierre_automatico')
  const { data: demo } = await admin.from('negocio').select('id').eq('es_demo', true).maybeSingle()
  if (demo) await asegurarDemo(event, admin, true) // la demo amanece limpia cada día
  return { ok: true, jornadasCerradas: data ?? 0 }
})
