import { createClient } from '@supabase/supabase-js'

// Cliente del navegador: clave anónima + sesión del usuario (RLS decide qué ve).
export default defineNuxtPlugin(() => {
  const { public: p } = useRuntimeConfig()
  const supabase = createClient(p.supabaseUrl, p.supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  })
  return { provide: { supabase } }
})
