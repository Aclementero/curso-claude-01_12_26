import { test, expect, type Page } from '@playwright/test'
import { loginAsAdmin } from './helpers/auth'

// Recorre el formulario con Tab y comprueba que el foco sigue el orden visual.
async function expectTabOrder(page: Page): Promise<void> {
    await page.locator('#main-content').focus()
    // En edición aparecen las fichas de ingredientes, cada una con su botón "Eliminar":
    // van después de la descripción y antes del selector de ingrediente.
    const removeButtons = page.getByRole('button', { name: /^Eliminar / })
    const chipRemoves = await removeButtons.count()
    const order = [
        page.getByRole('link', { name: 'Volver al listado de platos' }),
        page.getByLabel('Nombre del plato'),
        page.getByLabel('Precio (€)'),
        page.getByLabel('Categoría'),
        page.getByLabel('Disponible'),
        page.getByLabel('Descripción (opcional)'),
        ...Array.from({ length: chipRemoves }, (_, i) => removeButtons.nth(i)),
        page.getByLabel('Ingrediente', { exact: true }),
        page.getByLabel('Cantidad'),
        page.getByRole('button', { name: 'Añadir ingrediente' }),
        page.getByRole('link', { name: 'Cancelar' }),
        page.getByRole('button', { name: 'Guardar' }),
    ]
    for (const element of order) {
        await page.keyboard.press('Tab')
        await expect(element).toBeFocused()
    }
}

test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
    await page.goto('/restaurants/rest-1/dishes/new')
    // Esperar a que la app esté montada: si no, el primer Tab se pierde durante la carga.
    await expect(page.getByText('Nuevo plato')).toBeVisible()
})

test('muestra el formulario de nuevo plato', async ({ page }) => {
    await expect(page.getByText('Nuevo plato')).toBeVisible()
})

test('tiene encabezados y etiquetas en todos los campos', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1, name: 'Nuevo plato' })).toBeVisible()
    await expect(page.getByRole('heading', { level: 2, name: 'Ingredientes del plato' })).toBeVisible()
    for (const label of ['Nombre del plato', 'Precio (€)', 'Categoría', 'Disponible',
                         'Descripción (opcional)', 'Ingrediente', 'Cantidad']) {
        await expect(page.getByLabel(label, { exact: true })).toBeVisible()
    }
})

test('usa botones y enlaces reales', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Guardar' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Añadir ingrediente' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Cancelar' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Volver al listado de platos' })).toBeVisible()
})

test('Enter en un campo envía el formulario', async ({ page }) => {
    // Se intercepta la petición para no crear platos reales en la base de datos.
    await page.route('**/api/v1/restaurants/rest-1/dishes', route => route.fulfill({
        status: 201, contentType: 'application/json', body: JSON.stringify({ id: 'e2e-test' })
    }))
    const request = page.waitForRequest(r => r.method() === 'POST' && r.url().includes('/dishes'))
    await page.getByLabel('Nombre del plato').focus()
    await page.keyboard.type('Plato de prueba')
    await page.getByLabel('Precio (€)').focus()
    await page.keyboard.type('5')
    await page.keyboard.press('Enter')
    await request
})

test('el orden de tabulación sigue el orden visual', async ({ page }) => {
    await expectTabOrder(page)
})

test('el foco es visible al tabular', async ({ page }) => {
    await page.locator('#main-content').focus()
    for (let i = 0; i < 11; i++) {
        await page.keyboard.press('Tab')
        const outline = await page.evaluate(() => {
            const s = getComputedStyle(document.activeElement!)
            return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) }
        })
        expect(outline.style).not.toBe('none')
        expect(outline.width).toBeGreaterThanOrEqual(2)
    }
})

test('muestra errores por campo con datos incorrectos', async ({ page }) => {
    let posted = false
    page.on('request', r => { if (r.method() === 'POST' && r.url().includes('/dishes')) posted = true })

    await page.getByRole('button', { name: 'Guardar' }).focus()
    await page.keyboard.press('Enter')

    const name = page.getByLabel('Nombre del plato')
    await expect(name).toHaveAttribute('aria-invalid', 'true')
    await expect(name).toHaveAccessibleDescription('El nombre del plato es obligatorio.')
    await expect(page.getByLabel('Precio (€)'))
        .toHaveAccessibleDescription('El precio debe ser mayor que 0.')
    expect(posted).toBe(false)
})

test('lleva el foco al primer campo con error', async ({ page }) => {
    await page.getByRole('button', { name: 'Guardar' }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByLabel('Nombre del plato')).toBeFocused()
    await expect(page.getByRole('alert')).toHaveText('Revisa los 2 errores del formulario.')
})

test('traduce los errores de la API al campo afectado', async ({ page }) => {
    await page.route('**/api/v1/restaurants/rest-1/dishes', route => route.fulfill({
        status: 400, contentType: 'application/json',
        body: JSON.stringify({ error: 'InvalidPriceError', message: 'Price must be a positive number' })
    }))
    await page.getByLabel('Nombre del plato').fill('Plato')
    await page.getByLabel('Precio (€)').fill('3')
    await page.getByRole('button', { name: 'Guardar' }).press('Enter')
    await expect(page.getByLabel('Precio (€)'))
        .toHaveAccessibleDescription('El precio debe ser mayor que 0.')
})

test('añade y elimina un ingrediente con el teclado', async ({ page }) => {
    const select = page.getByLabel('Ingrediente', { exact: true })
    await select.focus()
    await page.keyboard.press('ArrowDown')   // primera opción tras "Seleccionar ingrediente"
    await page.keyboard.press('Tab')
    await page.keyboard.press('Control+A')
    await page.keyboard.type('2')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')

    const item = page.getByRole('listitem').filter({ hasText: '— 2' })
    await expect(item).toBeVisible()
    await expect(page.getByRole('status')).toContainText('añadido')

    const remove = item.getByRole('button', { name: /^Eliminar / })
    const box = await remove.boundingBox()
    expect(box!.width).toBeGreaterThanOrEqual(24)
    expect(box!.height).toBeGreaterThanOrEqual(24)

    await remove.focus()
    await page.keyboard.press('Enter')
    await expect(item).toHaveCount(0)
    await expect(page.getByRole('status')).toContainText('eliminado')
    await expect(select).toBeFocused()
})

test('deshabilita el botón mientras guarda', async ({ page }) => {
    await page.route('**/api/v1/restaurants/rest-1/dishes', async route => {
        await new Promise(r => setTimeout(r, 1000))
        await route.abort()
    })
    await page.getByLabel('Nombre del plato').fill('Plato')
    await page.getByLabel('Precio (€)').fill('3')
    await page.getByRole('button', { name: 'Guardar' }).press('Enter')
    await expect(page.getByRole('button', { name: 'Guardando...' })).toBeDisabled()
})

test('el modo edición es accesible', async ({ page }) => {
    await page.goto('/restaurants/rest-1/dishes')
    const editHref = await page.getByRole('row', { name: /Pizza Margarita/ })
        .getByRole('link', { name: /Editar/ }).getAttribute('href')
    await page.goto(editHref!)
    await expect(page.getByRole('heading', { level: 1, name: 'Editar plato' })).toBeVisible()
    await expect(page.getByLabel('Nombre del plato')).toHaveValue('Pizza Margarita')
    await expectTabOrder(page)
})

test('el primer Tab ofrece saltar al contenido', async ({ page }) => {
    await page.keyboard.press('Tab')
    const skip = page.getByRole('link', { name: 'Saltar al contenido principal' })
    await expect(skip).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator('#main-content')).toBeFocused()
})
