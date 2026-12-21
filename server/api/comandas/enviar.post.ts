import { enviarComandaSchema } from '~~/shared/schemas/servicio'
import { guardarComanda } from '../../utils/comandas'
import { requerirMiembro } from '../../utils/supabase'

export default defineEventHandler(async (event) => {
  const yo = await requerirMiembro(event, 'comanda.crear')
  const cuerpo = enviarComandaSchema.parse(await readBody(event))
  return guardarComanda(event, yo, cuerpo, 'app')
})
