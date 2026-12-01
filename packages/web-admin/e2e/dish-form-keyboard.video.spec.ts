import { test, expect, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { loginAsAdmin } from './helpers/auth'

const API = 'http://localhost:3000/api/v1'
const RESTAURANT_ID = 'rest-1'
const DISH_NAME = `Ensalada de la huerta ${Date.now()}`
const VIDEO_PATH = join(__dirname, 'videos', 'dish-form-keyboard.webm')
const CHROME_PATH = process.env.CHROME_PATH ?? '/bin/google-chrome'

// Vídeo de aceptación: todo el recorrido es con teclado (sin click, fill ni selectOption).
// slowMo y el tamaño fijo hacen que se pueda seguir cada acción en el vídeo.
// executablePath se repite porque test.use sustituye launchOptions completo.
test.use({
    video: { mode: 'on', size: { width: 1280, height: 800 } },
    viewport: { width: 1280, height: 800 },
    launchOptions: { slowMo: 300, executablePath: CHROME_PATH },
})

const pause = (page: Page) => page.waitForTimeout(500)

test('uso completo del formulario de platos solo con teclado', async ({ page }) => {
    // slowMo + pausas alargan el recorrido a más de 40 s: el timeout por defecto (30 s) no basta.
    test.setTimeout(120_000)
    await loginAsAdmin(page)
    await page.goto(`/restaurants/${RESTAURANT_ID}/dishes/new`)
    await expect(page.getByRole('heading', { level: 1, name: 'Nuevo plato' })).toBeVisible()
    const kb = page.keyboard
    const tab = async (times = 1) => { for (let i = 0; i < times; i++) { await kb.press('Tab'); await pause(page) } }
    const shiftTab = async (times = 1) => { for (let i = 0; i < times; i++) { await kb.press('Shift+Tab'); await pause(page) } }

    // 1. Saltar al contenido principal
    await tab(); await kb.press('Enter'); await pause(page)

    // 2. Guardar con datos incorrectos: aparecen los errores y el foco vuelve al nombre
    await tab(11); await kb.press('Enter'); await pause(page)
    await expect(page.getByLabel('Nombre del plato')).toBeFocused()
    await expect(page.getByRole('alert')).toBeVisible()

    // 3. Añadir "Tomate" con cantidad 2
    await tab(5); await kb.press('ArrowDown'); await pause(page)            // selector de ingrediente
    await tab(); await kb.press('Control+A'); await kb.type('2', { delay: 150 })
    await tab(); await kb.press('Enter'); await pause(page)                 // "Añadir ingrediente"
    await expect(page.getByRole('listitem').filter({ hasText: 'Tomate' })).toBeVisible()

    // 4. Eliminar "Tomate": desde "Añadir" hacia atrás hasta su botón; el foco vuelve al selector
    await shiftTab(3); await kb.press('Enter'); await pause(page)
    await expect(page.getByRole('listitem').filter({ hasText: 'Tomate' })).toHaveCount(0)
    await expect(page.getByLabel('Ingrediente', { exact: true })).toBeFocused()

    // 5. Volver al nombre y rellenar los datos correctos
    await shiftTab(5); await pause(page)
    await kb.type(DISH_NAME, { delay: 40 }); await pause(page)
    await tab(); await kb.press('Control+A'); await kb.type('9.5', { delay: 150 }); await pause(page)   // precio
    await tab(); await kb.press('ArrowUp'); await pause(page)                                          // categoría: Entrante
    await tab(2); await kb.type('Ensalada fresca de temporada', { delay: 40 }); await pause(page)     // descripción (tras Disponible)

    // 6. Guardar: vuelve al listado y aparece el plato nuevo
    await tab(5); await kb.press('Enter')
    await expect(page).toHaveURL(new RegExp(`/restaurants/${RESTAURANT_ID}/dishes$`))
    await expect(page.getByText(DISH_NAME)).toBeVisible()
    await pause(page)
})

// Guarda el vídeo en e2e/videos/ (la carpeta está en .gitignore).
test.afterEach(async ({ page }) => {
    const video = page.video()
    await page.close()
    if (video) {
        mkdirSync(dirname(VIDEO_PATH), { recursive: true })
        await video.saveAs(VIDEO_PATH)
    }
})

// Borra el plato creado por el test para que pueda repetirse.
test.afterAll(async ({ request }) => {
    const login = await request.post(`${API}/auth/login`, {
        data: { email: 'admin@resttek.com', password: 'admin@resttek.com' }
    })
    const { token } = await login.json()
    const headers = { Authorization: `Bearer ${token}` }
    const list = await request.get(`${API}/restaurants/${RESTAURANT_ID}/dishes`, { headers })
    const dishes: Array<{ id: string; name: string }> = await list.json()
    for (const dish of dishes.filter(d => d.name === DISH_NAME)) {
        await request.delete(`${API}/restaurants/${RESTAURANT_ID}/dishes/${dish.id}`, { headers })
    }
})
