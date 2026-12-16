import type { SupabaseClient } from '@supabase/supabase-js'
import type { H3Event } from 'h3'
import type { Rol } from '~~/shared/permisos'
import { claveDePin, correoInterno } from './supabase'

export const CODIGO_DEMO = 'demo'
// El PIN de la demo es público a propósito: el negocio es ficticio y se reinicia solo.
export const PIN_DEMO = '123456'
export const PERFILES_DEMO = ['administrador', 'encargado', 'camarero', 'cocina', 'barra'] as const
export type PerfilDemo = typeof PERFILES_DEMO[number]
// Cocina y Barra son dos pantallas de Preparación independientes: cada una ve solo su área
export const USUARIOS_DEMO: Record<PerfilDemo, { usuario: string, apodo: string, rol: Rol }> = {
  administrador: { usuario: 'administrador', apodo: 'Administrador', rol: 'administrador' },
  encargado: { usuario: 'encargado', apodo: 'Encargada', rol: 'encargado' },
  camarero: { usuario: 'camarero', apodo: 'Marta', rol: 'camarero' },
  cocina: { usuario: 'cocina', apodo: 'Cocina', rol: 'preparacion' },
  barra: { usuario: 'barra', apodo: 'Barra', rol: 'preparacion' }
}
// Segundo camarero ficticio: firma algunos pedidos de ejemplo pero no tiene botón de entrada
const SIN_ENTRADA = [{ usuario: 'pablo', apodo: 'Pablo', rol: 'camarero' as Rol }]
const HORAS_ENTRE_REINICIOS = 3

/** Crea la demo si no existe, crea sus usuarios y la reinicia si lleva tiempo sin hacerlo. */
export const asegurarDemo = async (event: H3Event, admin: SupabaseClient, forzar = false) => {
  let { data: negocio } = await admin.from('negocio').select('id, demo_reiniciada_en').eq('codigo_local', CODIGO_DEMO).maybeSingle()
  if (!negocio) {
    const { data, error } = await admin.from('negocio').insert({ nombre: 'Bar La Demo', codigo_local: CODIGO_DEMO, es_demo: true })
      .select('id, demo_reiniciada_en').single()
    if (error) throw createError({ statusCode: 500, statusMessage: error.message })
    negocio = data
  }
  const negocioId = negocio!.id as string

  for (const u of [...Object.values(USUARIOS_DEMO), ...SIN_ENTRADA]) {
    const { data: existe } = await admin.from('miembro').select('id').eq('negocio_id', negocioId).eq('usuario', u.usuario).maybeSingle()
    if (existe) continue
    const { data: creado, error } = await admin.auth.admin.createUser({
      email: correoInterno(CODIGO_DEMO, u.usuario),
      password: claveDePin(event, CODIGO_DEMO, u.usuario, PIN_DEMO),
      email_confirm: true
    })
    if (error || !creado.user) throw createError({ statusCode: 500, statusMessage: error?.message ?? 'No se pudo crear la demo' })
    const { error: e2 } = await admin.from('miembro').insert({ id: creado.user.id, negocio_id: negocioId, usuario: u.usuario, apodo: u.apodo, rol: u.rol })
    if (e2) throw createError({ statusCode: 500, statusMessage: e2.message })
    forzar = true // un usuario nuevo de Preparación necesita ver las áreas
  }

  const antigua = !negocio!.demo_reiniciada_en
    || Date.now() - new Date(negocio!.demo_reiniciada_en as string).getTime() > HORAS_ENTRE_REINICIOS * 3_600_000
  if (forzar || antigua) {
    const { error } = await admin.rpc('reiniciar_demo', { p_negocio: negocioId })
    if (error) throw createError({ statusCode: 500, statusMessage: error.message })
  }
  return negocioId
}

/** En la demo no se crean ni se cambian usuarios: se acumularían sin límite. */
export const prohibirEnDemo = async (admin: SupabaseClient, negocioId: string) => {
  const { data } = await admin.from('negocio').select('es_demo').eq('id', negocioId).maybeSingle()
  if (data?.es_demo) throw createError({ statusCode: 403, statusMessage: 'No disponible en la demo' })
}

