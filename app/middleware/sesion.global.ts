import { inicioDeRol } from '~~/shared/permisos'

const PUBLICAS = ['/', '/entrar', '/registro', '/demo', '/recuperar', '/restablecer', '/aviso-legal', '/privacidad']

export default defineNuxtRouteMiddleware(async (to) => {
  if (import.meta.server) return // la sesión vive en el navegador
  const sesion = useSesionStore()
  await sesion.iniciar()

  const publica = PUBLICAS.includes(to.path) || to.path.startsWith('/c/')
  if (!sesion.hayUsuario) {
    if (publica) return
    // Se recuerda a dónde iba (por ejemplo, a suscribirse) para volver tras entrar
    if (to.path === '/app') return navigateTo('/entrar')
    return navigateTo({ path: '/entrar', query: { volver: to.fullPath, ...(to.path.startsWith('/suscripcion') ? { aviso: 'suscribir' } : {}) } })
  }

  // Con sesión pero sin negocio: es un administrador recién confirmado
  if (!sesion.miembro) return ['/registro/negocio', '/restablecer'].includes(to.path) ? undefined : navigateTo('/registro/negocio')

  if (to.path === '/entrar' || to.path === '/registro') return navigateTo(inicioDeRol(sesion.miembro.rol))
})
