// CRUD genérico sobre una tabla de Supabase. RLS limita todo al negocio del usuario
// y solo el administrador puede escribir en la configuración.
export const useCrud = <T extends { id: string }>(tabla: string, orden = 'orden') => {
  const { $supabase } = useNuxtApp()
  const sesion = useSesionStore()
  const lista = ref<T[]>([]) as Ref<T[]>
  const error = ref('')

  const cargar = async () => {
    const { data, error: e } = await $supabase.from(tabla).select('*').order(orden, { ascending: true })
    if (e) error.value = e.message
    lista.value = (data ?? []) as T[]
  }
  const crear = async (valores: Partial<T> & Record<string, unknown>) => {
    const { error: e } = await $supabase.from(tabla).insert({ ...valores, negocio_id: sesion.miembro?.negocio_id })
    error.value = e?.message ?? ''
    await cargar()
    return !e
  }
  const actualizar = async (id: string, cambios: Partial<T>) => {
    const { error: e } = await $supabase.from(tabla).update(cambios as Record<string, unknown>).eq('id', id)
    error.value = e?.message ?? ''
    await cargar()
  }
  const borrar = async (id: string) => {
    const { error: e } = await $supabase.from(tabla).delete().eq('id', id)
    error.value = e?.message ?? ''
    await cargar()
  }
  return { lista, error, cargar, crear, actualizar, borrar }
}
