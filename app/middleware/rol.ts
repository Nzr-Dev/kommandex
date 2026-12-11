import { inicioDeRol, type Rol } from '~~/shared/permisos'

// Uso: definePageMeta({ middleware: 'rol', roles: ['administrador'] })
export default defineNuxtRouteMiddleware((to) => {
  if (import.meta.server) return
  const roles = (to.meta.roles ?? []) as Rol[]
  const { miembro } = useSesionStore()
  if (!miembro) return navigateTo('/entrar')
  if (roles.length && !roles.includes(miembro.rol)) return navigateTo(inicioDeRol(miembro.rol))
})
