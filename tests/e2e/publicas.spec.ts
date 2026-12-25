import { expect, test, type Page } from '@playwright/test'

const sinDesborde = async (page: Page) => {
  const { scroll, ancho } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, ancho: window.innerWidth }))
  expect(scroll, 'no debe haber scroll horizontal').toBeLessThanOrEqual(ancho)
}

test('la portada es una página comercial con planes y capturas', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Comandas claras')
  await expect(page.getByText('Herramienta de comandas para hostelería')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Probar la demo' }).first()).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Planes para cada local' })).toBeAttached()
  await expect(page.getByRole('button', { name: 'Suscribirse' })).toHaveCount(3)
  await expect(page.getByRole('heading', { name: '¿Por qué Kommandex?' })).toBeAttached()
  await expect(page.getByRole('heading', { name: 'Que no pare el servicio' })).toBeAttached()
  await expect(page.getByRole('contentinfo')).toBeVisible()
  await sinDesborde(page)
})

test('el tema es claro por defecto y se cambia a mano desde la portada', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).not.toHaveClass(/dark/)
  const interruptor = page.getByRole('switch', { name: /tema/i })
  await expect(interruptor).toBeVisible()
  await interruptor.click()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.reload()
  await expect(page.locator('html')).toHaveClass(/dark/)
})

test('recuperar contraseña pide el correo y no revela si existe', async ({ page }) => {
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
  await page.route('http://127.0.0.1:9/**', route => route.request().method() === 'OPTIONS'
    ? route.fulfill({ status: 204, headers: cors })
    : route.fulfill({ status: 400, headers: cors, contentType: 'application/json', body: '{"msg":"x"}' }))
  await page.goto('/recuperar')
  await page.waitForLoadState('networkidle')
  await page.getByPlaceholder('Correo').fill('nadie@ejemplo.es')
  await page.getByRole('button', { name: 'Enviar enlace' }).click()
  await expect(page.getByText('Si ese correo tiene una cuenta')).toBeVisible()
})

test('un enlace de recuperación sin sesión se rechaza con claridad', async ({ page }) => {
  await page.goto('/restablecer')
  await expect(page.getByText('no es válido o ha caducado')).toBeVisible()
})

test('/planes lleva a la sección de planes de la portada', async ({ page }) => {
  await page.goto('/planes')
  await expect(page).toHaveURL(/\/#planes$/)
})

test('suscribirse sin sesión lleva a iniciar sesión y avisa', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Suscribirse' }).nth(1).click()
  await expect(page).toHaveURL(/\/entrar\?.*aviso=suscribir/)
  await expect(page.getByText('Para suscribirte debes iniciar sesión o registrarte')).toBeVisible()
})

test('la página de suscripción rechaza planes que no existen', async ({ page }) => {
  await page.goto('/suscripcion/inventado')
  await expect(page).toHaveURL(/\/#planes$/)
})

test('la demo ofrece cinco perfiles, con Cocina y Barra separadas', async ({ page }) => {
  await page.goto('/demo')
  await expect(page.getByRole('button', { name: 'Entrar' })).toHaveCount(5)
  await expect(page.getByText('Preparación · Cocina')).toBeVisible()
  await expect(page.getByText('Preparación · Barra')).toBeVisible()
  await sinDesborde(page)
})

test('la demo avisa si el servidor falla', async ({ page }) => {
  await page.route('**/api/demo/entrar', route => route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }))
  await page.goto('/demo')
  await page.getByRole('button', { name: 'Entrar' }).first().click()
  await expect(page.getByRole('alert')).not.toBeEmpty()
})

test('las rutas privadas llevan a la pantalla de entrada', async ({ page }) => {
  for (const ruta of ['/sala', '/pantalla', '/admin']) {
    await page.goto(ruta)
    await expect(page).toHaveURL(/\/entrar\?volver=/)
  }
})

test('el formulario de empleado pide código, usuario y PIN la primera vez', async ({ page }) => {
  await page.goto('/entrar')
  await expect(page.getByPlaceholder('Código de local')).toBeVisible()
  await expect(page.getByPlaceholder('Usuario')).toBeVisible()
  await expect(page.getByPlaceholder('PIN (6 números)')).toBeVisible()
  await sinDesborde(page)
})

test('el código de local se recuerda y solo se pide usuario y PIN', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('kx-local', 'demo'))
  await page.goto('/entrar')
  await expect(page.getByText('Local:')).toBeVisible()
  await expect(page.getByPlaceholder('Código de local')).toHaveCount(0)
})

// Navegación con sesión de administrador simulada: el menú no desaparece al ir a Reservas
test('en administración la navegación se mantiene y la flecha vuelve a Inicio', async ({ page }) => {
  const sb = 'http://127.0.0.1:9'
  const id = '00000000-0000-0000-0000-0000000000aa'
  const sesion = { access_token: 'x.y.z', refresh_token: 'r', token_type: 'bearer', expires_in: 99999, expires_at: Math.floor(Date.now() / 1000) + 99999, user: { id, aud: 'authenticated' } }
  await page.addInitScript(s => localStorage.setItem('sb-127-auth-token', JSON.stringify(s)), sesion)
  await page.route(`${sb}/rest/v1/**`, (r) => {
    const t = new URL(r.request().url()).pathname.replace('/rest/v1/', '')
    const unico = (r.request().headers().accept ?? '').includes('vnd.pgrst.object')
    const datos: Record<string, unknown> = {
      miembro: { id, negocio_id: 'n1', usuario: 'ana', apodo: 'Ana', rol: 'administrador' },
      negocio: { nombre: 'Bar Prueba', codigo_local: 'prueba', es_demo: false, nombres_roles: null }
    }
    const d = datos[t] ?? []
    return r.fulfill({ json: unico && Array.isArray(d) ? null : d })
  })
  await page.routeWebSocket(/127\.0\.0\.1:9/, () => {})
  await page.goto('/admin')
  const menu = page.getByRole('navigation', { name: 'Secciones de administración' })
  await expect(menu).toBeVisible()
  await menu.getByRole('link', { name: 'Reservas' }).click()
  await expect(page).toHaveURL(/\/admin\/reservas$/)
  await expect(menu).toBeVisible()
  await menu.getByRole('link', { name: 'Inicio' }).click()
  await expect(page).toHaveURL(/\/admin$/)
  await expect(menu).toBeVisible()
})

test('una carta pública inexistente no rompe la página', async ({ page }) => {
  await page.goto('/c/noexiste')
  await expect(page.getByText('No hemos encontrado esta carta')).toBeVisible()
})

test('el manifest permite instalar la aplicación', async ({ request }) => {
  const r = await request.get('/manifest.webmanifest')
  expect(r.ok()).toBe(true)
  const m = await r.json()
  expect(m.display).toBe('standalone')
  const tamanos = m.icons.map((i: { sizes: string }) => i.sizes)
  expect(tamanos).toContain('192x192')
  expect(tamanos).toContain('512x512')
  expect(m.icons.some((i: { purpose: string }) => i.purpose === 'maskable')).toBe(true)
})

test('la guía de uso cambia de rol y las páginas legales son públicas', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('tab', { name: 'Camarero' })).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('tab', { name: 'Preparación' }).click()
  await expect(page.getByText('Los pedidos aparecen en filas')).toBeVisible()
  for (const [ruta, titulo] of [['/aviso-legal', 'Aviso legal'], ['/privacidad', 'Privacidad']] as const) {
    await page.goto(ruta)
    await expect(page.getByRole('heading', { name: titulo, level: 1 })).toBeVisible()
  }
})

test('la demo permite abrir otra ya existente con su código', async ({ page }) => {
  await page.goto('/demo')
  await expect(page.getByPlaceholder('Código de la demo (opcional)')).toBeVisible()
  let cuerpo: { codigo?: string } = {}
  await page.route('**/api/demo/entrar', (route) => {
    cuerpo = route.request().postDataJSON()
    return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ statusMessage: 'No existe ninguna demo con ese código, o ya caducó.' }) })
  })
  await page.getByPlaceholder('Código de la demo (opcional)').fill('dk7m2x9q')
  await page.getByRole('button', { name: 'Entrar' }).first().click()
  await expect(page.getByRole('alert')).toContainText('No existe ninguna demo')
  expect(cuerpo.codigo).toBe('dk7m2x9q')
})

test('la guía y las preguntas hablan de alérgenos y de la carta con QR único', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('tab', { name: 'Administrador' }).click()
  await expect(page.getByRole('tabpanel')).toContainText('alérgenos')
  await expect(page.getByRole('tabpanel')).toContainText('QR es único')
  await expect(page.getByText('¿Puedo indicar los alérgenos de cada producto?')).toBeAttached()
  await sinDesborde(page)
})

test('la portada ofrece instalar la app y explica los pasos si el navegador no lo propone', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Instalar la app' }).click()
  await expect(page.getByRole('dialog').getByText('Instalar Kommandex')).toBeVisible()
  await expect(page.getByRole('dialog').getByText(/Instalar aplicación|Añadir a pantalla de inicio/)).toBeVisible()
})
