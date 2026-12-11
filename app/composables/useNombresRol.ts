import { NOMBRES_ROL_POR_DEFECTO, type Rol } from '~~/shared/permisos'

/** Nombres de rol del negocio (el administrador puede renombrarlos en Ajustes). */
export const useNombresRol = () => {
  const { $supabase } = useNuxtApp()
  const personalizados = useState<Partial<Record<Rol, string>>>('nombres-rol', () => ({}))
  const cargar = async () => {
    const { data } = await $supabase.from('negocio').select('nombres_roles').maybeSingle()
    personalizados.value = (data?.nombres_roles ?? {}) as Partial<Record<Rol, string>>
  }
  const nombreRol = (r: Rol) => personalizados.value[r]?.trim() || NOMBRES_ROL_POR_DEFECTO[r]
  return { nombreRol, cargar }
}
