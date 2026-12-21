import { defineStore } from 'pinia'
import type { Rol } from '~~/shared/permisos'
import type { HorarioLocal } from '~~/shared/jornada'

export interface MiembroSesion {
  id: string
  negocio_id: string
  usuario: string
  apodo: string
  rol: Rol
}

export type { FranjaHorario, HorarioLocal } from '~~/shared/jornada'

export interface NegocioSesion {
  nombre: string, codigo_local: string, es_demo: boolean, alergia_activa: boolean
  inventario_activo: boolean, tardia_minutos: number, zona_horaria: string
  horario: HorarioLocal | null
  aviso_jornada: boolean, aviso_jornada_margen_min: number, aviso_jornada_respaldo_horas: number
}

const CAMPOS_NEGOCIO = 'nombre, codigo_local, es_demo, alergia_activa, inventario_activo, tardia_minutos, zona_horaria, horario, aviso_jornada, aviso_jornada_margen_min, aviso_jornada_respaldo_horas'

export const useSesionStore = defineStore('sesion', () => {
  const { $supabase } = useNuxtApp()
  const miembro = ref<MiembroSesion | null>(null)
  const negocio = ref<NegocioSesion | null>(null)
  const hayUsuario = ref(false)
  const listo = ref(false)

  const cargarMiembro = async () => {
    const { data: s } = await $supabase.auth.getSession()
    hayUsuario.value = !!s.session
    if (!s.session) { miembro.value = null; negocio.value = null; return }
    const { data } = await $supabase.from('miembro').select('id, negocio_id, usuario, apodo, rol').eq('id', s.session.user.id).maybeSingle()
    miembro.value = (data as MiembroSesion | null) ?? null
    if (miembro.value) {
      const { data: n } = await $supabase.from('negocio').select(CAMPOS_NEGOCIO).maybeSingle()
      negocio.value = (n as NegocioSesion | null) ?? null
    } else negocio.value = null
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
    const eraDemo = negocio.value?.es_demo ?? false
    await $supabase.auth.signOut()
    miembro.value = null
    negocio.value = null
    hayUsuario.value = false
    // Quien sale de la demo vuelve a la página principal; el personal, a su pantalla de entrada
    await navigateTo(eraDemo ? '/' : '/entrar')
  }

  return { miembro, negocio, hayUsuario, listo, iniciar, cargarMiembro, api, salir }
})
