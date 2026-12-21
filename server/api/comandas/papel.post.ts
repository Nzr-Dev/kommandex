import { comandaPapelSchema } from '~~/shared/schemas/servicio'
import { guardarComanda } from '../../utils/comandas'
import { clienteAdmin, requerirMiembro } from '../../utils/supabase'

// Registra después una comanda que se tomó en papel (por ejemplo, durante un corte de luz).
// Se guarda con su hora real, como ya servida: no va a Preparación y cuenta en las ventas.
export default defineEventHandler(async (event) => {
  const yo = await requerirMiembro(event, 'papel.registrar')
  const { cerrarCuenta, ...cuerpo } = comandaPapelSchema.parse(await readBody(event))
  const r = await guardarComanda(event, yo, { ...cuerpo, tardia: false, soloRegistrar: true }, 'papel')
  if (cerrarCuenta && !r.repetida) {
    const { error } = await clienteAdmin(event).rpc('cerrar_cuenta', {
      p_negocio: yo.negocio_id, p_cuenta: r.cuenta_id, p_miembro: yo.id, p_reabrir: false
    })
    if (error) throw createError({ statusCode: 409, statusMessage: `La comanda se registró, pero no se pudo cerrar la cuenta: ${error.message}` })
  }
  return r
})
