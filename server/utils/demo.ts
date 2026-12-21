import { createHmac, randomInt } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { H3Event } from 'h3'
import type { Rol } from '~~/shared/permisos'
import { claveDePin, correoInterno } from './supabase'

// El PIN de la demo es público a propósito: el negocio es ficticio y caduca solo.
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
// Cada visitante tiene su propia demo: un negocio ficticio que caduca solo.
export const HORAS_DEMO = 4 // se renueva cada vez que se entra
const MAX_DEMOS_POR_IP_Y_HORA = 4
const MAX_DEMOS_ACTIVAS = 60
export const COOKIE_DEMO = 'kx-demo'
// Sin letras ni cifras que se confundan (0/o, 1/l/i) para que el código se pueda dictar
const ALFABETO = 'abcdefghjkmnpqrstuvwxyz23456789'

const generarCodigo = () => 'd' + Array.from({ length: 7 }, () => ALFABETO[randomInt(ALFABETO.length)]).join('')
export const normalizarCodigo = (c: string) => c.trim().toLowerCase().replace(/[^a-z0-9]/g, '')
const huellaIp = (event: H3Event) => {
  const ip = getRequestIP(event, { xForwardedFor: true })
  if (!ip) return null
  const { pinSecret } = useRuntimeConfig(event)
  return createHmac('sha256', pinSecret || 'sin-secreto').update(`ip|${ip}`).digest('hex').slice(0, 32)
}

/** Crea los usuarios que falten de una demo (en paralelo: son seis). */
const asegurarUsuarios = async (event: H3Event, admin: SupabaseClient, negocioId: string, codigo: string) => {
  const { data: existentes } = await admin.from('miembro').select('usuario').eq('negocio_id', negocioId)
  const hay = new Set((existentes ?? []).map(m => m.usuario as string))
  const faltan = [...Object.values(USUARIOS_DEMO), ...SIN_ENTRADA].filter(u => !hay.has(u.usuario))
  await Promise.all(faltan.map(async (u) => {
    const { data: creado, error } = await admin.auth.admin.createUser({
      email: correoInterno(codigo, u.usuario),
      password: claveDePin(event, codigo, u.usuario, PIN_DEMO),
      email_confirm: true
    })
    if (error || !creado.user) throw createError({ statusCode: 500, statusMessage: error?.message ?? 'No se pudo crear la demo' })
    const { error: e2 } = await admin.from('miembro').insert({ id: creado.user.id, negocio_id: negocioId, usuario: u.usuario, apodo: u.apodo, rol: u.rol })
    if (e2) throw createError({ statusCode: 500, statusMessage: e2.message })
  }))
  return faltan.length > 0
}

/** Borra una demo: primero sus datos y miembros, después sus usuarios de acceso. */
export const borrarDemo = async (admin: SupabaseClient, negocioId: string) => {
  const { data: miembros } = await admin.from('miembro').select('id').eq('negocio_id', negocioId)
  const { error } = await admin.rpc('borrar_demo', { p_negocio: negocioId })
  if (error) throw createError({ statusCode: 500, statusMessage: error.message })
  await Promise.all((miembros ?? []).map(m => admin.auth.admin.deleteUser(m.id as string)))
}

/** Borra las demos caducadas (y la antigua demo compartida, que no tiene caducidad). */
export const limpiarDemos = async (admin: SupabaseClient, maximo = 20) => {
  const { data } = await admin.from('negocio').select('id')
    .eq('es_demo', true).or(`demo_expira_en.is.null,demo_expira_en.lt.${new Date().toISOString()}`).limit(maximo)
  let borradas = 0
  for (const n of data ?? []) {
    try { await borrarDemo(admin, n.id as string); borradas++ } catch { /* se reintenta en la siguiente limpieza */ }
  }
  return borradas
}

/** Reinicia los datos de la demo y deja activado el inventario, que en un negocio real viene apagado. */
const reiniciarDemo = async (admin: SupabaseClient, negocioId: string) => {
  const { error } = await admin.rpc('reiniciar_demo', { p_negocio: negocioId })
  if (error) throw createError({ statusCode: 500, statusMessage: error.message })
  await admin.from('negocio').update({ inventario_activo: true }).eq('id', negocioId).eq('es_demo', true)
}

/** Crea una demo nueva, con sus usuarios y sus datos de ejemplo. */
const crearDemo = async (event: H3Event, admin: SupabaseClient) => {
  await limpiarDemos(admin, 5).catch(() => 0) // la limpieza es un extra: nunca impide crear
  for (let intento = 0; intento < 5; intento++) {
    const codigo = generarCodigo()
    const { data, error } = await admin.rpc('crear_demo', {
      p_codigo: codigo, p_ip: huellaIp(event), p_max_ip: MAX_DEMOS_POR_IP_Y_HORA, p_max_total: MAX_DEMOS_ACTIVAS, p_horas: HORAS_DEMO
    })
    if (error) {
      if (error.message.includes('LIMITE_IP')) throw createError({ statusCode: 429, statusMessage: 'Has creado demasiadas demos seguidas. Espera un rato o abre la que ya tienes con su código.' })
      if (error.message.includes('LIMITE_TOTAL')) throw createError({ statusCode: 503, statusMessage: 'Ahora mismo hay muchas demos abiertas. Vuelve a intentarlo en unos minutos.' })
      if (error.message.includes('duplicate') || error.code === '23505') continue // código repetido: se prueba otro
      throw createError({ statusCode: 500, statusMessage: error.message })
    }
    const negocioId = data as string
    try {
      await asegurarUsuarios(event, admin, negocioId, codigo)
      await reiniciarDemo(admin, negocioId)
    } catch (e) {
      await borrarDemo(admin, negocioId).catch(() => {}) // no se deja una demo a medias
      throw e
    }
    return { id: negocioId, codigo }
  }
  throw createError({ statusCode: 500, statusMessage: 'No se pudo crear la demo' })
}

/** Abre una demo existente que no haya caducado y le renueva el tiempo. */
const abrirDemo = async (event: H3Event, admin: SupabaseClient, codigo: string) => {
  const { data } = await admin.from('negocio').select('id, demo_expira_en').eq('codigo_local', codigo).eq('es_demo', true).maybeSingle()
  if (!data?.demo_expira_en || new Date(data.demo_expira_en as string).getTime() < Date.now()) return null
  const id = data.id as string
  await admin.from('negocio').update({ demo_expira_en: new Date(Date.now() + HORAS_DEMO * 3_600_000).toISOString() }).eq('id', id)
  if (await asegurarUsuarios(event, admin, id, codigo)) await reiniciarDemo(admin, id)
  return { id, codigo }
}

/**
 * Qué demo usa este visitante: la del código que escribe, si no la de su cookie y,
 * si no tiene ninguna, se crea una nueva.
 */
export const demoDelVisitante = async (event: H3Event, admin: SupabaseClient, codigoPedido?: string) => {
  if (codigoPedido) {
    const abierta = await abrirDemo(event, admin, normalizarCodigo(codigoPedido))
    if (!abierta) throw createError({ statusCode: 404, statusMessage: 'No existe ninguna demo con ese código, o ya caducó.' })
    return abierta
  }
  const deCookie = getCookie(event, COOKIE_DEMO)
  const abierta = deCookie ? await abrirDemo(event, admin, normalizarCodigo(deCookie)) : null
  return abierta ?? await crearDemo(event, admin)
}

/** En la demo no se crean ni se cambian usuarios: se acumularían sin límite. */
export const prohibirEnDemo = async (admin: SupabaseClient, negocioId: string) => {
  const { data } = await admin.from('negocio').select('es_demo').eq('id', negocioId).maybeSingle()
  if (data?.es_demo) throw createError({ statusCode: 403, statusMessage: 'No disponible en la demo' })
}

