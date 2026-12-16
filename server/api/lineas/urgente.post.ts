import { puede } from '~~/shared/permisos'
import { urgenteSchema } from '~~/shared/schemas/servicio'
import { clienteAdmin, nivelCuenta, requerirMiembro, sinAcceso } from '../../utils/supabase'

// Marcar o quitar «urgente»: lo hace el camarero sobre lo suyo y Preparación sobre su área.
export default defineEventHandler(async (event) => {
  const yo = await requerirMiembro(event)
  const { lineaIds, urgente } = urgenteSchema.parse(await readBody(event))
  const admin = clienteAdmin(event)

  const { data: lineas } = await admin.from('linea').select('id, area_id, autor_id, comanda(cuenta_id)')
    .in('id', lineaIds).eq('negocio_id', yo.negocio_id)
  if (!lineas?.length) throw createError({ statusCode: 404, statusMessage: 'Líneas no encontradas' })

  let areas: string[] | null = null // null: todas
  if (yo.rol === 'preparacion') {
    const { data } = await admin.from('miembro_area').select('area_id').eq('miembro_id', yo.id)
    areas = (data ?? []).map(x => x.area_id)
  }

  for (const l of lineas) {
    const desdePreparacion = puede(yo.rol, 'pantalla.ver') && (!areas || areas.includes(l.area_id ?? ''))
    let desdeSala = false
    if (puede(yo.rol, 'comanda.crear')) {
      const cuentaId = (l.comanda as unknown as { cuenta_id: string } | null)?.cuenta_id
      const nivel = cuentaId ? await nivelCuenta(admin, yo.id, cuentaId) : 'ninguno'
      desdeSala = nivel === 'total' || (nivel === 'compartido' && l.autor_id === yo.id)
    }
    if (!desdePreparacion && !desdeSala) throw sinAcceso()
  }

  const { data, error } = await admin.rpc('marcar_urgente', {
    p_negocio: yo.negocio_id, p_miembro: yo.id, p_lineas: lineas.map(l => l.id), p_urgente: urgente
  })
  if (error) throw createError({ statusCode: 409, statusMessage: error.message })
  return { cambiadas: data as number }
})
