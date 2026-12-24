import type { H3Event } from 'h3'
import type { EnviarComanda } from '~~/shared/schemas/servicio'
import { clienteAdmin, nivelCuenta, nivelMesa, sinAcceso, type Miembro } from './supabase'

interface Opcion { id: string, nombre: string, suplemento: number, grupo_id: string }
interface Grupo { id: string, producto_id: string, obligatorio: boolean }

/**
 * Valida y guarda una comanda. La usan el envío normal del camarero y el registro de comandas en papel.
 * - `tardia`: la comanda se tomó hace rato sin conexión; Preparación la verá marcada para confirmar si ya se hizo.
 * - `soloRegistrar`: queda en la cuenta como servida y no va a Preparación.
 */
export const guardarComanda = async (event: H3Event, yo: Miembro, cuerpo: EnviarComanda, origen: 'app' | 'papel' = 'app') => {
  const admin = clienteAdmin(event)

  // Modo de mesas: en «asignado» no se puede pedir en mesas ajenas
  if (cuerpo.cuentaId) {
    if (await nivelCuenta(admin, yo.id, cuerpo.cuentaId) === 'ninguno') throw sinAcceso()
  } else {
    for (const m of cuerpo.mesaIds ?? []) if (await nivelMesa(admin, yo.id, m) === 'ninguno') throw sinAcceso()
  }

  const productoIds = [...new Set(cuerpo.lineas.map(l => l.productoId))]
  const [{ data: productos }, { data: areas }, { data: grupos }] = await Promise.all([
    admin.from('producto').select('id, nombre, precio, estado').eq('negocio_id', yo.negocio_id).in('id', productoIds),
    admin.from('producto_area').select('producto_id, area_id').in('producto_id', productoIds),
    admin.from('modificador_grupo').select('id, producto_id, obligatorio').in('producto_id', productoIds)
  ])
  const grupoIds = (grupos ?? []).map(g => g.id)
  const { data: opciones } = grupoIds.length
    ? await admin.from('modificador_opcion').select('id, nombre, suplemento, grupo_id').in('grupo_id', grupoIds)
    : { data: [] as Opcion[] }

  const lineas: Record<string, unknown>[] = []
  for (const l of cuerpo.lineas) {
    const p = productos?.find(x => x.id === l.productoId)
    if (!p) throw createError({ statusCode: 400, statusMessage: 'Producto no encontrado' })
    if (p.estado !== 'disponible') throw createError({ statusCode: 409, statusMessage: `${p.nombre} no está disponible` })

    const gruposP = (grupos ?? []).filter((g: Grupo) => g.producto_id === p.id)
    const elegidas = l.opcionIds.map(id => (opciones ?? []).find((o: Opcion) => o.id === id && gruposP.some(g => g.id === o.grupo_id)))
    if (elegidas.some(o => !o)) throw createError({ statusCode: 400, statusMessage: 'Opción no válida' })
    for (const g of gruposP.filter(g => g.obligatorio)) {
      if (!elegidas.some(o => o!.grupo_id === g.id)) throw createError({ statusCode: 400, statusMessage: `Falta elegir una opción en ${p.nombre}` })
    }
    const sufijo = elegidas.length ? ` (${elegidas.map(o => o!.nombre).join(', ')})` : ''
    const precio = Number(p.precio) + elegidas.reduce((s, o) => s + Number(o!.suplemento), 0)
    const areasP = (areas ?? []).filter(a => a.producto_id === p.id).map(a => a.area_id)

    // Un producto con varias áreas genera una línea por área; el precio solo va en la primera.
    ;(areasP.length ? areasP : [null]).forEach((areaId, i) => {
      lineas.push({
        producto_id: p.id, area_id: areaId, nombre: p.nombre + sufijo,
        opciones: elegidas.map(o => o!.nombre).join(', ') || null,
        precio: i === 0 ? precio : 0, cantidad: l.cantidad, nota: l.nota ?? null, pase: l.pase,
        urgente: l.urgente, alergia: l.alergia, alergia_texto: l.alergia ? (l.alergiaTexto ?? null) : null,
        descuenta: i === 0 // el stock se descuenta una sola vez por producto
      })
    })
  }

  const { data, error } = await admin.rpc('enviar_comanda', {
    p_negocio: yo.negocio_id, p_miembro: yo.id, p_cuenta: cuerpo.cuentaId ?? null,
    p_mesas: cuerpo.mesaIds ?? null, p_etiqueta: cuerpo.etiqueta ?? null, p_comensales: cuerpo.comensales ?? null,
    p_clave: cuerpo.claveUnica, p_lineas: lineas,
    p_tomada_en: cuerpo.tomadaEn ?? null, p_tardia: cuerpo.tardia && !cuerpo.soloRegistrar,
    p_solo_registrar: cuerpo.soloRegistrar, p_origen: origen
  })
  if (error) {
    const ocupada = error.code === '23505'
    throw createError({ statusCode: ocupada ? 409 : 400, statusMessage: ocupada ? 'La mesa ya tiene una cuenta abierta' : error.message })
  }
  return data as { comanda_id: string, cuenta_id: string, numero: number, repetida: boolean }
}
