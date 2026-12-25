// Genera las capturas de la portada con la app real y datos simulados (Supabase falso).
// Uso: pnpm build && node scripts/capturas.mjs   (necesita PW_CHROMIUM si Chromium no es el de Playwright)
import { chromium } from '@playwright/test'
import { spawn } from 'node:child_process'
import { setTimeout as espera } from 'node:timers/promises'

const PUERTO = 3200
const SB = 'https://mock.supabase.co'
const ID = '00000000-0000-0000-0000-0000000000aa'
const ahora = Date.now()
const hace = min => new Date(ahora - min * 60000).toISOString()

const mesaIds = Object.fromEntries(['1', '2', '3', '4', '5', '6', '7', '8'].map(n => [n, `10000000-0000-0000-0000-00000000000${n}`]))
const cuentas = { 3: 'c3', 5: 'c5', 6: 'c6' }
const mesas = Object.entries(mesaIds).map(([n, id]) => ({
  id, numero: n, tipo: 'mesa', zona_id: 'z1',
  cuenta_mesa: cuentas[n] ? [{ abierta: true, cuenta_id: cuentas[n] }] : []
}))
const plano = [
  ['1', 18, 22, 'cuadrada'], ['2', 42, 22, 'cuadrada'], ['3', 66, 22, 'redonda'], ['4', 86, 24, 'cuadrada'],
  ['5', 20, 62, 'redonda'], ['6', 46, 66, 'rectangular'], ['7', 72, 64, 'cuadrada'], ['8', 88, 84, 'cuadrada']
].map(([n, x, y, forma]) => ({ mesa_id: mesaIds[n], x, y, ancho: forma === 'rectangular' ? 24 : 16, alto: 19, forma, angulo: n === '6' ? -12 : n === '7' ? 15 : 0 }))
const separadores = [{ id: 's1', x: 50, y: 44, largo: 80, angulo: 0 }]

const lineaLista = (id, nombre, cuenta, num, estado = 'lista', min = 2) => ({ id, nombre, cantidad: 2, area_id: 'a2', autor_id: ID, estado, creada_en: hace(min), liberada_en: null, area: { nombre: 'Barra', cronometro: false, umbral_min: null }, comanda: { cuenta_id: cuenta, cuenta: { cuenta_mesa: [{ mesa: { numero: num } }] } } })

const productos = [
  ['Caña', 2.2, 'c1'], ['Tinto de verano', 3.0, 'c1'], ['Refresco', 2.5, 'c1'], ['Café', 1.6, 'c1'],
  ['Croquetas de jamón', 9.5, 'c2'], ['Hamburguesa', 12.5, 'c2'], ['Patatas bravas', 6.5, 'c2'], ['Ensalada mixta', 8.0, 'c2']
].map(([nombre, precio, cat], i) => ({ id: `p${i}`, nombre, precio, imagen: null, categoria_id: cat, estado: 'disponible', modificador_grupo: [] }))

const tarjeta = (cid, num, numMesa, lineas, autor = 'Marta') => lineas.map(([id, nombre, cant, estado, min, nota, extra = {}]) => ({
  id, nombre, cantidad: cant, nota: nota ?? null, pase: 1, estado, opciones: null, urgente: false, alergia: false, alergia_texto: null, lista_en: estado === 'lista' ? hace(1) : null,
  creada_en: hace(min), liberada_en: null, comanda_id: cid, ...extra,
  comanda: { numero: num, cuenta_id: `c${num}`, enviada_en: hace(15), autor_nombre: autor, cuenta: { etiqueta: null, comensales: 4, cuenta_mesa: [{ mesa: { numero: numMesa } }] } }
}))
const lineasCocina = [
  ...tarjeta('k1', 12, '3', [['l1', 'Hamburguesa (Poco hecha)', 2, 'pendiente', 13, 'Una sin cebolla', { opciones: 'Poco hecha' }], ['l2', 'Patatas bravas', 1, 'pendiente', 13]]),
  ...tarjeta('k2', 13, '5', [['l3', 'Croquetas de jamón', 2, 'pendiente', 3, null, { alergia: true, alergia_texto: 'Frutos secos' }], ['l4', 'Ensalada mixta', 1, 'pendiente', 3, 'Sin tomate']], 'Pablo'),
  ...tarjeta('k3', 14, '6', [['l5', 'Hamburguesa', 1, 'pendiente', 1, null, { urgente: true }]], 'Pablo'),
  ...tarjeta('k4', 11, '2', [['l6', 'Patatas bravas', 2, 'lista', 9]], 'Pablo')
]

const resumen = {
  jornada: { id: 'j1', apertura: hace(300) }, abiertas: 3,
  resumen: {
    total: 486.7, cuentas: 21,
    por_hora: { '13': 62.4, '14': 118.9, '15': 74.2, '19': 58.3, '20': 96.8, '21': 76.1 },
    por_producto: { 'Caña': { cantidad: 64, importe: 140.8 }, 'Hamburguesa': { cantidad: 14, importe: 175 }, 'Croquetas de jamón': { cantidad: 12, importe: 114 }, 'Tinto de verano': { cantidad: 18, importe: 54 } },
    por_camarero: { 'Marta': 240.5, 'Pablo': 246.2 }, por_zona: { 'Sala': 410.2, 'Terraza': 76.5 }, por_area: { 'Cocina': 330.1, 'Barra': 156.6 }
  }
}

function tabla(url, cabeceras) {
  const t = url.pathname.replace('/rest/v1/', '')
  const unico = (cabeceras.accept ?? '').includes('vnd.pgrst.object')
  const dev = d => (unico ? (Array.isArray(d) ? d[0] ?? null : d) : d)
  switch (t) {
    case 'miembro': return dev({ id: ID, negocio_id: 'n1', usuario: 'marta', apodo: 'Marta', rol: ROL })
    case 'negocio': return dev({ nombre: 'Bar La Plaza', codigo_local: 'dk7m2x9q', es_demo: true, alergia_activa: true, nombres_roles: null, inventario_activo: true, tardia_minutos: 10, zona_horaria: 'Europe/Madrid', horario: null, aviso_jornada: false, aviso_jornada_margen_min: 60, aviso_jornada_respaldo_horas: 18 })
    case 'mesa': return url.searchParams.get('select')?.startsWith('numero') ? dev({ numero: '3' }) : mesas
    case 'zona': return [{ id: 'z1', nombre: 'Sala' }]
    case 'linea': return url.searchParams.get('select')?.includes('area(nombre,') ? [lineaLista('x1', 'Caña', 'c6', '6'), lineaLista('x2', 'Refresco', 'c6', '6'), lineaLista('x3', 'Tapa', 'c3', '3', 'pendiente', 6)] : lineasCocina.filter(l => (url.searchParams.get('estado') ?? '').includes('lista') ? l.estado === 'lista' : l.estado !== 'lista')
    case 'perfil_salon': return dev({ perfil_mesa: plano, perfil_separador: separadores })
    case 'categoria': return [{ id: 'c1', nombre: 'Bebidas' }, { id: 'c2', nombre: 'Comidas' }]
    case 'producto': return productos
    case 'nota_rapida': return [{ id: 'n1', texto: 'Sin hielo', nota_rapida_categoria: [], nota_rapida_producto: [] }, { id: 'n2', texto: 'Sin gluten', nota_rapida_categoria: [], nota_rapida_producto: [] }, { id: 'n3', texto: 'Para compartir', nota_rapida_categoria: [], nota_rapida_producto: [] }]
    case 'carta': return []
    case 'cuenta_mesa': return url.searchParams.get('select') === 'cuenta_id' ? dev({ cuenta_id: 'c3' }) : []
    case 'area': return [{ id: 'a1', nombre: 'Cocina', cronometro: true, umbral_min: 10, sonido: true }]
    case 'miembro_area': return [{ area_id: 'a1' }]
    case 'comanda': return [{ id: 'm1', numero: 12, enviada_en: hace(13), linea: [
      { id: 'q1', autor_id: ID, nombre: 'Hamburguesa', precio: 12.5, cantidad: 2, nota: 'Una sin cebolla', pase: 1, estado: 'en_preparacion', area: { nombre: 'Cocina' } },
      { id: 'q2', autor_id: ID, nombre: 'Caña', precio: 2.2, cantidad: 3, nota: null, pase: 1, estado: 'lista', area: { nombre: 'Barra' } }] }]
    case 'cuenta': return []
    default: return []
  }
}
let ROL = 'camarero'

async function preparar(ctx) {
  const sesion = { access_token: 'x.y.z', refresh_token: 'r', token_type: 'bearer', expires_in: 99999, expires_at: Math.floor(Date.now() / 1000) + 99999, user: { id: ID, aud: 'authenticated', email: 'm@x.es' } }
  await ctx.addInitScript(([s, a]) => { try { localStorage.setItem('sb-mock-auth-token', JSON.stringify(s)); localStorage.setItem('kx-vista', 'mapa'); localStorage.setItem('kx-area', a) } catch { /* sin almacenamiento */ } }, [sesion, 'a1'])
  await ctx.route(`${SB}/rest/v1/**`, async (r) => {
    const u = new URL(r.request().url())
    const h = r.request().headers()
    if (u.pathname.includes('/rpc/')) return r.fulfill({ json: u.pathname.endsWith('mis_niveles_cuentas') ? [{ cuenta_id: 'c6', nivel: 'total' }] : 'total' })
    return r.fulfill({ json: tabla(u, h) })
  })
  await ctx.route(`${SB}/auth/**`, r => r.fulfill({ json: { user: sesion.user } }))
  await ctx.route('**/api/jornada/resumen', r => r.fulfill({ json: resumen }))
  await ctx.routeWebSocket(/mock\.supabase\.co/, (ws) => {
    ws.onMessage((m) => {
      try {
        const d = JSON.parse(String(m))
        if (d.event === 'phx_join') ws.send(JSON.stringify({ topic: d.topic, event: 'phx_reply', payload: { status: 'ok', response: { postgres_changes: [] } }, ref: d.ref, join_ref: d.join_ref }))
      } catch { /* sin almacenamiento */ }
    })
  })
}

const srv = spawn('node', ['.output/server/index.mjs'], {
  env: { ...process.env, PORT: String(PUERTO), NUXT_PUBLIC_SUPABASE_URL: SB, NUXT_PUBLIC_SUPABASE_ANON_KEY: 'sb_publishable_x', NUXT_SUPABASE_SERVICE_KEY: 'x', NUXT_PIN_SECRET: 'x' }, stdio: 'ignore'
})
await espera(2500)
const navegador = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined })
const base = `http://localhost:${PUERTO}`
try {
  const movil = await navegador.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  await preparar(movil)
  ROL = 'camarero'
  let p = await movil.newPage()
  await p.goto(`${base}/sala`); await p.waitForSelector('button[aria-label="Mesa 3"]'); await espera(600)
  await p.screenshot({ path: 'public/capturas/sala-mapa.png' })
  await p.goto(`${base}/sala/mesa/${mesaIds['3']}`); await p.waitForSelector('text=Caña'); await espera(500)
  await p.getByText('Comidas').first().click(); await espera(300)
  await p.getByText('Croquetas de jamón').first().click(); await espera(300)
  await p.getByText('Hamburguesa').first().click(); await espera(500)
  await p.screenshot({ path: 'public/capturas/sala-comanda.png' })
  await movil.close()

  const tablet = await navegador.newContext({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 1.5 })
  ROL = 'preparacion'
  await preparar(tablet)
  p = await tablet.newPage()
  await p.goto(`${base}/pantalla`); await p.waitForSelector('text=Hamburguesa'); await espera(800)
  await p.screenshot({ path: 'public/capturas/preparacion.png', fullPage: true })
  ROL = 'administrador'
  p = await tablet.newPage()
  await p.goto(`${base}/admin/jornada`); await p.waitForSelector('text=Ventas'); await espera(800)
  await p.screenshot({ path: 'public/capturas/admin-jornada.png' })
  await tablet.close()
} finally {
  await navegador.close(); srv.kill()
}
