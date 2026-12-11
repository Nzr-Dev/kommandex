// Suscripción a los cambios del servicio (Supabase Realtime, respeta RLS).
// Al reconectar o volver a la pantalla se recarga todo, para no perder nada.
export const useTiempoReal = (alCambiar: () => void, alInsertarLinea?: (fila: Record<string, unknown>) => void) => {
  const { $supabase } = useNuxtApp()
  const estado = ref<'conectando' | 'activo' | 'caido'>('conectando')
  let canal: ReturnType<typeof $supabase.channel> | null = null
  let espera: ReturnType<typeof setTimeout> | undefined

  const disparar = () => { clearTimeout(espera); espera = setTimeout(alCambiar, 250) }
  const alVolver = () => { if (document.visibilityState === 'visible') alCambiar() }

  onMounted(() => {
    canal = $supabase.channel(`servicio-${Math.random().toString(36).slice(2)}`)
    for (const tabla of ['linea', 'cuenta', 'cuenta_mesa', 'comanda']) {
      canal.on('postgres_changes', { event: '*', schema: 'public', table: tabla }, (p) => {
        if (tabla === 'linea' && p.eventType === 'INSERT') alInsertarLinea?.(p.new)
        disparar()
      })
    }
    canal.subscribe((s) => {
      const antes = estado.value
      estado.value = s === 'SUBSCRIBED' ? 'activo' : 'caido'
      if (s === 'SUBSCRIBED' && antes === 'caido') alCambiar()
    })
    document.addEventListener('visibilitychange', alVolver)
  })
  onBeforeUnmount(() => {
    clearTimeout(espera)
    document.removeEventListener('visibilitychange', alVolver)
    if (canal) void $supabase.removeChannel(canal)
  })
  return { estado }
}
