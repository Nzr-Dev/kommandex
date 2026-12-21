import { clienteAdmin } from '../../../utils/supabase'
import { aspectoSeguro } from '../../../../shared/cartaAspecto'
import { ALERGENO_IDS } from '../../../../shared/alergenos'

// Carta pública (la del QR): solo lectura y solo lo que se enseñaría a un cliente.
// Se busca por `codigo_carta`, que es distinto del código de local de los empleados y se puede renovar.
export default defineEventHandler(async (event) => {
  const codigo = String(getRouterParam(event, 'codigo') ?? '').toLowerCase()
  if (!/^[a-z0-9]{4,12}$/.test(codigo)) throw createError({ statusCode: 404, statusMessage: 'Carta no encontrada' })
  const admin = clienteAdmin(event)
  const { data: negocio } = await admin.from('negocio')
    .select('id, nombre, alergenos_modo, carta_aspecto')
    .eq('codigo_carta', codigo).maybeSingle()
  if (!negocio) throw createError({ statusCode: 404, statusMessage: 'Carta no encontrada' })

  const [cats, prods, cartas] = await Promise.all([
    admin.from('categoria').select('id, nombre').eq('negocio_id', negocio.id).order('orden'),
    admin.from('producto').select('id, nombre, precio, imagen, estado, categoria_id, alergenos, alergenos_revisado, modificador_grupo(nombre, modificador_opcion(nombre, suplemento))')
      .eq('negocio_id', negocio.id).neq('estado', 'oculto').order('orden'),
    admin.from('carta').select('carta_producto(producto_id)').eq('negocio_id', negocio.id).eq('activa', true)
  ])
  // Si hay cartas activas, solo se enseñan sus productos (igual que en la sala)
  const permitidos = new Set((cartas.data ?? []).flatMap(c => (c.carta_producto as { producto_id: string }[]).map(p => p.producto_id)))
  const productos = (prods.data ?? []).filter(p => !permitidos.size || permitidos.has(p.id))
  const modo = ['bolitas', 'bolitas_texto', 'texto'].includes(negocio.alergenos_modo) ? negocio.alergenos_modo : 'bolitas_texto'
  setHeader(event, 'cache-control', 'public, max-age=60, stale-while-revalidate=300')
  return {
    nombre: negocio.nombre,
    alergenosModo: modo,
    aspecto: aspectoSeguro(negocio.carta_aspecto),
    categorias: (cats.data ?? []).map(c => ({
      id: c.id, nombre: c.nombre,
      productos: productos.filter(p => p.categoria_id === c.id).map(p => ({
        id: p.id, nombre: p.nombre, precio: Number(p.precio), imagen: p.imagen, agotado: p.estado === 'agotado',
        // Solo se envían alérgenos conocidos; «sin revisar» nunca se presenta como «sin alérgenos»
        alergenos: ((p.alergenos ?? []) as string[]).filter(a => ALERGENO_IDS.includes(a)),
        alergenosRevisado: Boolean(p.alergenos_revisado),
        opciones: (p.modificador_grupo as { nombre: string, modificador_opcion: { nombre: string, suplemento: number }[] }[])
          .map(g => ({ grupo: g.nombre, opciones: g.modificador_opcion.map(o => ({ nombre: o.nombre, suplemento: Number(o.suplemento) })) }))
      }))
    })).filter(c => c.productos.length)
  }
})
