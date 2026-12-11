import { expect, test, type Page } from '@playwright/test'

const sinDesborde = async (page: Page) => {
  const { scroll, ancho } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, ancho: window.innerWidth }))
  expect(scroll, 'no debe haber scroll horizontal').toBeLessThanOrEqual(ancho)
}

test('la portada enseña el logo y los accesos', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Kommandex' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Entrar' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Probar la demo' })).toBeVisible()
  await sinDesborde(page)
})

test('la página de planes es una maqueta sin cobros', async ({ page }) => {
  await page.goto('/planes')
  await expect(page.getByText('no hay cobros ni suscripciones reales')).toBeVisible()
  await sinDesborde(page)
})

test('la demo ofrece los cuatro perfiles', async ({ page }) => {
  await page.goto('/demo')
  for (const perfil of ['Camarero', 'Cocina y barra', 'Encargado', 'Administrador']) {
    await expect(page.getByRole('button', { name: `Entrar como ${perfil.toLowerCase()}` })).toBeVisible()
  }
  await sinDesborde(page)
})

test('la demo avisa si el servidor falla', async ({ page }) => {
  await page.route('**/api/demo/entrar', route => route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }))
  await page.goto('/demo')
  await page.getByRole('button', { name: 'Entrar como camarero' }).click()
  await expect(page.getByRole('alert')).not.toBeEmpty()
})

test('las rutas privadas llevan a la pantalla de entrada', async ({ page }) => {
  for (const ruta of ['/sala', '/pantalla', '/admin']) {
    await page.goto(ruta)
    await expect(page).toHaveURL(/\/entrar$/)
  }
})

test('la pantalla de entrada pide código, usuario y PIN', async ({ page }) => {
  await page.goto('/entrar')
  await expect(page.locator('input').first()).toBeVisible()
  expect(await page.locator('input').count()).toBeGreaterThanOrEqual(3)
  await sinDesborde(page)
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
