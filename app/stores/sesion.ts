import { defineStore } from 'pinia'
import type { Rol } from '~~/shared/permisos'

export interface MiembroSesion {
  id: string
  negocio_id: string
  usuario: string
  apodo: string
  rol: Rol
}

export const useSesionStore = defineStore('sesion', () => {
  const { $supabase } = useNuxtApp()
  const miembro = ref<MiembroSesion | null>(null)
  const hayUsuario = ref(false)
  const listo = ref(false)

  const cargarMiembro = async () => {
    const { data: s } = await $supabase.auth.getSession()
    hayUsuario.value = !!s.session
    if (!s.session) { miembro.value = null; return }
    const { data } = await $supabase.from('miembro').select('id, negocio_id, usuario, apodo, rol').eq('id', s.session.user.id).maybeSingle()
    miembro.value = (data as MiembroSesion | null) ?? null
  }

  const iniciar = async () => {
    if (listo.value) return
    await cargarMiembro()
    $supabase.auth.onAuthStateChange(() => { void cargarMiembro() })
    listo.value = true
  }

  const token = async () => (await $supabase.auth.getSession()).data.session?.access_token ?? ''

  /** Llamada a una ruta de servidor con la sesión actual. */
  const api = async <T>(url: string, cuerpo?: object): Promise<T> =>
    $fetch<T>(url, { method: 'POST', body: cuerpo, headers: { Authorization: `Bearer ${await token()}` } })

  const salir = async () => {
    await $supabase.auth.signOut()
    miembro.value = null
    hayUsuario.value = false
    await navigateTo('/entrar')
  }

  return { miembro, hayUsuario, listo, iniciar, cargarMiembro, api, salir }
})
