import { inicioDeRol } from '~~/shared/permisos'

const PUBLICAS = ['/', '/entrar', '/registro', '/demo', '/planes']

export default defineNuxtRouteMiddleware(async (to) => {
  if (import.meta.server) return // la sesión vive en el navegador
  const sesion = useSesionStore()
  await sesion.iniciar()

  const publica = PUBLICAS.includes(to.path) || to.path.startsWith('/c/')
  if (!sesion.hayUsuario) return publica ? undefined : navigateTo('/entrar')

  // Con sesión pero sin negocio: es un administrador recién confirmado
  if (!sesion.miembro) return to.path === '/registro/negocio' ? undefined : navigateTo('/registro/negocio')

  if (to.path === '/entrar' || to.path === '/registro') return navigateTo(inicioDeRol(sesion.miembro.rol))
})
