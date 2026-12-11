import { puede, type Permiso } from '~~/shared/permisos'

export const usePermisos = () => {
  const sesion = useSesionStore()
  return {
    rol: computed(() => sesion.miembro?.rol ?? null),
    puede: (p: Permiso) => puede(sesion.miembro?.rol, p)
  }
}
