# Plan: Formulario de platos accesible con teclado (WCAG 2.2 AA)

## Título y metadatos

- **Issue:** sin-issue (en `scripts/issues.json`: "Accesibilizar el formulario de platos")
- **Tipo:** feature
- **Proyectos afectados:** web-admin
- **Fecha:** 2026-11-24
- **Estado:** implementado (pendiente de revisión)
- **Estimación total:** 15 tareas, ~2 h 15 min

## Objetivo

Que un administrador o gerente pueda crear y editar platos en `web-admin` usando solo el teclado, con un orden de tabulación lógico, un foco siempre visible y errores comprensibles, cumpliendo WCAG 2.2 nivel AA. La prueba de aceptación es un vídeo de Playwright que muestra el uso completo del formulario solo con el teclado.

## Alcance

**Incluye**

- Formulario de creación y edición de platos (`/restaurants/:restaurantId/dishes/new` y `/restaurants/:restaurantId/dishes/:id/edit`).
- Estructura semántica: título, etiquetas asociadas a cada campo, elemento `<form>` y botones y enlaces reales.
- Orden de tabulación lógico y foco visible en todos los elementos interactivos.
- Enlace "Saltar al contenido principal" en el layout de `web-admin`, necesario para no recorrer la barra lateral con el teclado.
- Validación en el cliente con errores por campo, en español, anunciados a tecnologías de apoyo.
- Añadir y quitar ingredientes con el teclado, con gestión del foco.
- Auditoría automática WCAG 2.2 AA del formulario con axe.
- Playwright como herramienta de tests end-to-end en `web-admin` y el vídeo de aceptación.

**No incluye**

- Otros formularios de `web-admin` (ingredientes, empleados, restaurante), salvo el enlace de salto del layout.
- Cambios en la API o en sus mensajes de error.
- Rediseño del tema de colores global (ver dudas sobre el contraste).
- Pruebas con lectores de pantalla reales (NVDA, Orca, VoiceOver).

## Contexto

- **Situación actual del formulario** (`packages/web-admin/src/app/features/dishes/pages/dish-form/`):
  - Los botones son `<div>` con `(click)`, así que no reciben el foco ni responden a Enter o Espacio: "Guardar" y "Cancelar" (`dish-form.component.html:81-88`), "Añadir ingrediente" (`:74-76`) y "Eliminar ingrediente" (`:58-60`). Incumple 2.1.1 (Teclado) y 4.1.2 (Nombre, función, valor).
  - Las etiquetas son `<div class="fake-label">` sin asociar a su campo (`:18,23,28,37,45`). El selector de ingrediente y la cantidad no tienen etiqueta, solo un placeholder (`:67-73`). Incumple 1.3.1 (Información y relaciones) y 3.3.2 (Etiquetas o instrucciones).
  - El título es un `<div class="fake-title">` (`:7`) y el subtítulo de ingredientes otro `<div>` (`:51`), sin encabezados. Incumple 1.3.1.
  - No hay elemento `<form>`: Enter no envía el formulario.
  - El enlace de volver solo contiene un icono, sin nombre accesible (`:4-6`). Incumple 2.4.4 y 4.1.2.
  - No hay validación en el cliente. Los errores llegan de la API de uno en uno, en inglés (`Dish name is required`, `Price must be a positive number`, `packages/api/src/errors/DomainErrors.ts:123-132`) y se muestran en un `<div class="alert-error">` sin `role` (`:11-13`). Incumple 3.3.1 (Identificación de errores) y 3.3.3 (Sugerencias ante errores).
  - `addIngredient()` no hace nada si no hay ingrediente seleccionado, sin avisar (`dish-form.component.ts:97-98`). Al quitar un ingrediente, el foco se pierde porque el elemento desaparece.
  - El botón de quitar ingrediente mide unos 16×16 px (icono de 12 px con 2 px de relleno, `dish-form.component.css:71-78`). Incumple 2.5.8 (Tamaño del objetivo, mínimo 24×24 px).
- **Estilos globales** (`packages/web-admin/src/styles.css`): `button { outline: none }` (`:54-60`) elimina el foco de los botones. `.form-control:focus` (`:135-139`) solo cambia el borde y una sombra suave. `--text-muted: #5c6378` sobre `--bg-card: #1a1e2b` tiene un contraste aproximado de 2,8:1, por debajo del 4,5:1 que exige 1.4.3. Se usa en placeholders y en el enlace de volver.
- **Layout:** la barra lateral del `ShellComponent` (`packages/web-admin/src/app/core/layout/shell.component.html`) tiene muchos enlaces antes del contenido y no hay mecanismo para saltarlos. Incumple 2.4.1 (Evitar bloques).
- **Validación de la API** (`packages/api/src/services/dish.service.ts:100-105`): nombre obligatorio y precio mayor que 0. Son los "datos incorrectos" que usará el vídeo.
- **Datos de prueba:** el seed crea el restaurante `rest-1` con ingredientes (entre ellos "Tomate", en kg) y el usuario `admin@resttek.com`.
- **Piezas existentes que se reutilizan:** `DishStore`, `DishService`, `IngredientStore`, la variable `--border-focus: #4ade80` (contraste aproximado de 9,7:1 sobre el fondo de la tarjeta, suficiente para 1.4.11 y 2.4.7).
- **Restricciones:**
  - `web-admin` no tiene runner de tests. Playwright hará de herramienta de TDD: cada tarea empieza con un test end-to-end que falla.
  - Playwright no está instalado y no hay navegadores descargados. Hay un Chrome del sistema en `/bin/google-chrome`.
  - Los tests necesitan la API (puerto 3000) y `web-admin` (puerto 4200) en marcha, y la base de datos sembrada (`npm run seed`).
- **Cómo se verifica:** tests de Playwright en `packages/web-admin/e2e/` (`cd packages/web-admin && npx playwright test <fichero>`), auditoría con `@axe-core/playwright`, `npm run build -w @resttek/web-admin` y el vídeo final.

## Tareas

Cada tarea se hace en TDD: primero el test que falla, luego el código mínimo que lo hace pasar, y después la limpieza. Duración máxima de 10 minutos por tarea. En el frontal, los tests son end-to-end con Playwright.

### T1 — Instalar y configurar Playwright en web-admin

- **Duración estimada:** 10 min
- **Proyecto y ficheros:** web-admin. `packages/web-admin/package.json`, nuevo `packages/web-admin/playwright.config.ts`, nuevo `packages/web-admin/e2e/helpers/auth.ts`, nuevo `packages/web-admin/e2e/dish-form.spec.ts`, `packages/web-admin/.gitignore`
- **Test primero (rojo):**
  - Caso: con sesión de admin, `/restaurants/rest-1/dishes/new` muestra el texto "Nuevo plato".
  - Ejemplo de código del test:

    ```ts
    // e2e/helpers/auth.ts
    import type { Page } from '@playwright/test'

    export async function loginAsAdmin(page: Page): Promise<void> {
        const res = await page.request.post('http://localhost:3000/api/v1/auth/login', {
            data: { email: 'admin@resttek.com', password: 'admin@resttek.com' }
        })
        const { token, employee } = await res.json()
        await page.addInitScript(([t, u]) => {
            localStorage.setItem('auth_token', t)
            localStorage.setItem('auth_user', u)
        }, [token, JSON.stringify(employee)])
    }

    // e2e/dish-form.spec.ts
    import { test, expect } from '@playwright/test'
    import { loginAsAdmin } from './helpers/auth'

    test.beforeEach(async ({ page }) => {
        await loginAsAdmin(page)
        await page.goto('/restaurants/rest-1/dishes/new')
    })

    test('muestra el formulario de nuevo plato', async ({ page }) => {
        await expect(page.getByText('Nuevo plato')).toBeVisible()
    })
    ```

  - Comando: `cd packages/web-admin && npx playwright test e2e/dish-form.spec.ts` (falla porque Playwright no está instalado).
- **Código (verde):**
  - `npm install -D @playwright/test @axe-core/playwright -w @resttek/web-admin`.
  - `playwright.config.ts` con `testDir: 'e2e'`, `baseURL: 'http://localhost:4200'`, `use.launchOptions.executablePath: process.env.CHROME_PATH ?? '/bin/google-chrome'` (sin descargar navegadores), `use.video: 'retain-on-failure'`, y `webServer` con dos entradas (`npm run dev:api` desde la raíz en el puerto 3000 y `npm run start` en el 4200), ambas con `reuseExistingServer: true`.
  - Script `"e2e": "playwright test"` en `packages/web-admin/package.json`.
  - Añadir `/test-results`, `/playwright-report` y `/e2e/videos` al `.gitignore` de `web-admin` (ver dudas sobre el vídeo).
- **Refactor:** ninguno.

### T2 — Enlace "Saltar al contenido principal"

- **Duración estimada:** 8 min
- **Proyecto y ficheros:** web-admin (layout). `packages/web-admin/src/app/core/layout/shell.component.html`, `shell.component.css`, `packages/web-admin/e2e/dish-form.spec.ts`
- **Test primero (rojo):**
  - Caso: el primer Tab enfoca el enlace "Saltar al contenido principal", y al pulsar Enter el foco pasa al contenido principal.
  - Ejemplo de código del test:

    ```ts
    test('el primer Tab ofrece saltar al contenido', async ({ page }) => {
        await page.keyboard.press('Tab')
        const skip = page.getByRole('link', { name: 'Saltar al contenido principal' })
        await expect(skip).toBeFocused()
        await page.keyboard.press('Enter')
        await expect(page.locator('#main-content')).toBeFocused()
    })
    ```

  - Comando: `cd packages/web-admin && npx playwright test e2e/dish-form.spec.ts -g "saltar"`
- **Código (verde):** primer elemento del shell `<a class="skip-link" href="#main-content" (click)="focusMain($event)">Saltar al contenido principal</a>`. El contenedor del `<router-outlet>` pasa a `<main id="main-content" tabindex="-1">`. `focusMain()` evita la navegación por hash del router y llama a `focus()` sobre `#main-content`. CSS: el enlace queda fuera de la pantalla salvo con `:focus`.
- **Refactor:** ninguno.

### T3 — Encabezados y etiquetas asociadas

- **Duración estimada:** 10 min
- **Proyecto y ficheros:** web-admin. `packages/web-admin/src/app/features/dishes/pages/dish-form/dish-form.component.html`, `dish-form.component.css`, `packages/web-admin/e2e/dish-form.spec.ts`
- **Test primero (rojo):**
  - Casos: hay un `h1` "Nuevo plato" y un `h2` "Ingredientes del plato"; cada campo se localiza por su etiqueta.
  - Ejemplo de código del test:

    ```ts
    test('tiene encabezados y etiquetas en todos los campos', async ({ page }) => {
        await expect(page.getByRole('heading', { level: 1, name: 'Nuevo plato' })).toBeVisible()
        await expect(page.getByRole('heading', { level: 2, name: 'Ingredientes del plato' })).toBeVisible()
        for (const label of ['Nombre del plato', 'Precio (€)', 'Categoría', 'Disponible',
                             'Descripción (opcional)', 'Ingrediente', 'Cantidad']) {
            await expect(page.getByLabel(label, { exact: true })).toBeVisible()
        }
    })
    ```

  - Comando: `cd packages/web-admin && npx playwright test e2e/dish-form.spec.ts -g "etiquetas"`
- **Código (verde):** `fake-title` pasa a `<h1>`, `fake-subtitle` a `<h2>`, y cada `fake-label` a `<label for="dish-...">` con un `id` en su control (`dish-name`, `dish-price`, `dish-category`, `dish-available`, `dish-description`, `dish-new-ingredient`, `dish-new-ingredient-qty`). Las etiquetas "Ingrediente" y "Cantidad" son visibles. Mantener el aspecto ajustando las clases CSS a los nuevos elementos.
- **Refactor:** renombrar las clases `fake-*` a nombres descriptivos (`form-label`, `page-title`, `section-title`).

### T4 — Botones y enlaces reales dentro de un `<form>`

- **Duración estimada:** 10 min
- **Proyecto y ficheros:** web-admin. `dish-form.component.html`, `dish-form.component.css`, `packages/web-admin/e2e/dish-form.spec.ts`
- **Test primero (rojo):**
  - Casos: existen los botones "Guardar" y "Añadir ingrediente", y los enlaces "Cancelar" y "Volver al listado de platos"; Enter en el campo nombre intenta enviar el formulario.
  - Ejemplo de código del test:

    ```ts
    test('usa botones y enlaces reales', async ({ page }) => {
        await expect(page.getByRole('button', { name: 'Guardar' })).toBeVisible()
        await expect(page.getByRole('button', { name: 'Añadir ingrediente' })).toBeVisible()
        await expect(page.getByRole('link', { name: 'Cancelar' })).toBeVisible()
        await expect(page.getByRole('link', { name: 'Volver al listado de platos' })).toBeVisible()
    })

    test('Enter en un campo envía el formulario', async ({ page }) => {
        const request = page.waitForRequest(r => r.method() === 'POST' && r.url().includes('/dishes'))
        await page.getByLabel('Nombre del plato').focus()
        await page.keyboard.type('Plato de prueba')
        await page.getByLabel('Precio (€)').focus()
        await page.keyboard.type('5')
        await page.keyboard.press('Enter')
        await request
    })
    ```

  - Comando: `cd packages/web-admin && npx playwright test e2e/dish-form.spec.ts -g "botones|Enter"`
- **Código (verde):**
  - Envolver los campos y acciones en `<form (ngSubmit)="onSubmit()" novalidate>`.
  - "Guardar": `<button type="submit" class="btn btn-primary">`.
  - "Añadir ingrediente": `<button type="button" aria-label="Añadir ingrediente">` (con `type="button"` para que no envíe el formulario).
  - "Cancelar": `<a class="btn btn-secondary" [routerLink]="listUrl">`, porque navega.
  - Volver: añadir `aria-label="Volver al listado de platos"` al enlace del icono, y `aria-hidden="true"` a los iconos decorativos.
  - Quitar ingrediente: `<button type="button" [attr.aria-label]="'Eliminar ' + getIngredientName(ing.ingredientId)">`.
- **Refactor:** el test de Enter crea un plato; borrarlo por API en un `afterEach`, o mover el test a T8 cuando haya validación (ver nota en T15).

### T5 — Orden de tabulación lógico

- **Duración estimada:** 8 min
- **Proyecto y ficheros:** web-admin. `dish-form.component.html`, `packages/web-admin/e2e/dish-form.spec.ts`
- **Test primero (rojo):**
  - Caso: desde el contenido principal, cada Tab enfoca el siguiente elemento en el orden visual.
  - Ejemplo de código del test:

    ```ts
    test('el orden de tabulación sigue el orden visual', async ({ page }) => {
        await page.locator('#main-content').focus()
        const order = [
            page.getByRole('link', { name: 'Volver al listado de platos' }),
            page.getByLabel('Nombre del plato'),
            page.getByLabel('Precio (€)'),
            page.getByLabel('Categoría'),
            page.getByLabel('Disponible'),
            page.getByLabel('Descripción (opcional)'),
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
    })
    ```

  - Comando: `cd packages/web-admin && npx playwright test e2e/dish-form.spec.ts -g "orden"`
- **Código (verde):** si el test falla, reordenar el DOM para que coincida con el orden visual de la rejilla de dos columnas. No usar `tabindex` positivos.
- **Refactor:** ninguno.

### T6 — Foco visible en todos los elementos

- **Duración estimada:** 8 min
- **Proyecto y ficheros:** web-admin. `packages/web-admin/src/styles.css`, `packages/web-admin/e2e/dish-form.spec.ts`
- **Test primero (rojo):**
  - Caso: al tabular, cada elemento enfocado muestra un contorno de al menos 2 px.
  - Ejemplo de código del test:

    ```ts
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
    ```

  - Comando: `cd packages/web-admin && npx playwright test e2e/dish-form.spec.ts -g "foco es visible"`
- **Código (verde):** quitar `outline: none` de la regla `button` y de `.form-control:focus`. Añadir una regla global `:focus-visible { outline: 2px solid var(--border-focus); outline-offset: 2px; }`. Mantener la sombra de `.form-control:focus` como refuerzo.
- **Refactor:** ninguno.

### T7 — Errores por campo con validación en el cliente

- **Duración estimada:** 10 min
- **Proyecto y ficheros:** web-admin. `dish-form.component.ts`, `dish-form.component.html`, `dish-form.component.css`, `packages/web-admin/e2e/dish-form.spec.ts`
- **Test primero (rojo):**
  - Caso: al guardar con nombre vacío y precio 0, se muestran dos errores en español, cada campo queda marcado como inválido y enlazado a su mensaje, y no se envía nada a la API.
  - Ejemplo de código del test:

    ```ts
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
    ```

  - Comando: `cd packages/web-admin && npx playwright test e2e/dish-form.spec.ts -g "errores por campo"`
- **Código (verde):** señal `fieldErrors = signal<{ name?: string; price?: string }>({})` y método `validate()` que comprueba nombre no vacío y precio mayor que 0. `onSubmit()` llama a `validate()` y no envía si hay errores. En la plantilla, bajo cada campo, `<p class="field-error" id="dish-name-error">` cuando hay error, y en el control `[attr.aria-invalid]` y `[attr.aria-describedby]`. En el precio, `min="0.01"` y `step="0.01"`.
- **Refactor:** ninguno.

### T8 — Foco en el primer error y anuncio del resumen

- **Duración estimada:** 8 min
- **Proyecto y ficheros:** web-admin. `dish-form.component.ts`, `dish-form.component.html`, `packages/web-admin/e2e/dish-form.spec.ts`
- **Test primero (rojo):**
  - Caso: tras un envío inválido, el foco pasa al primer campo con error y un mensaje con `role="alert"` resume cuántos errores hay.
  - Ejemplo de código del test:

    ```ts
    test('lleva el foco al primer campo con error', async ({ page }) => {
        await page.getByRole('button', { name: 'Guardar' }).focus()
        await page.keyboard.press('Enter')
        await expect(page.getByLabel('Nombre del plato')).toBeFocused()
        await expect(page.getByRole('alert')).toHaveText('Revisa los 2 errores del formulario.')
    })
    ```

  - Comando: `cd packages/web-admin && npx playwright test e2e/dish-form.spec.ts -g "primer campo con error"`
- **Código (verde):** tras validar, enfocar el primer control inválido con `document.getElementById(...)?.focus()` (o `viewChild` del campo). El bloque `alert-error` pasa a `<div class="alert-error" role="alert">` y muestra el resumen o el error del servidor.
- **Refactor:** ninguno.

### T9 — Errores del servidor en el campo correspondiente

- **Duración estimada:** 8 min
- **Proyecto y ficheros:** web-admin. `dish-form.component.ts`, `packages/web-admin/e2e/dish-form.spec.ts`
- **Test primero (rojo):**
  - Caso: si la API responde 400 con `error: 'InvalidPriceError'`, el error aparece en español bajo el precio y no en inglés.
  - Ejemplo de código del test:

    ```ts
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
    ```

  - Comando: `cd packages/web-admin && npx playwright test e2e/dish-form.spec.ts -g "errores de la API"`
- **Código (verde):** en el `catch` de `onSubmit()`, mapear `err.error.error` (`DishNameRequiredError` → `name`, `InvalidPriceError` → `price`) a `fieldErrors`; cualquier otro error, al resumen en español "No se pudo guardar el plato. Inténtalo de nuevo."
- **Refactor:** extraer los mensajes a una constante `DISH_FORM_MESSAGES` compartida por T7 y T9.

### T10 — Añadir y quitar ingredientes con el teclado

- **Duración estimada:** 10 min
- **Proyecto y ficheros:** web-admin. `dish-form.component.ts`, `dish-form.component.html`, `dish-form.component.css`, `packages/web-admin/e2e/dish-form.spec.ts`
- **Test primero (rojo):**
  - Casos: se añade "Tomate" con cantidad 2 solo con el teclado; aparece en la lista y se anuncia; al eliminarlo, desaparece, se anuncia y el foco vuelve al selector de ingrediente. El botón de eliminar mide al menos 24×24 px.
  - Ejemplo de código del test:

    ```ts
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
    ```

  - Comando: `cd packages/web-admin && npx playwright test e2e/dish-form.spec.ts -g "ingrediente con el teclado"`
- **Código (verde):**
  - Los ingredientes del plato pasan a `<ul aria-label="Ingredientes añadidos">` con `<li>`.
  - Región `<p role="status" class="visually-hidden">` con señal `announcement`; `addIngredient()` escribe "Tomate (kg) añadido" y `removeIngredient()` "Tomate (kg) eliminado".
  - Tras eliminar, enfocar el selector `#dish-new-ingredient`.
  - Si se pulsa "Añadir ingrediente" sin ingrediente o con cantidad 0 o negativa, mostrar un error asociado al campo en lugar de no hacer nada.
  - CSS del botón de eliminar: `min-width: 24px; min-height: 24px`.
- **Refactor:** ninguno.

### T11 — Estado de guardado accesible

- **Duración estimada:** 5 min
- **Proyecto y ficheros:** web-admin. `dish-form.component.html`, `packages/web-admin/e2e/dish-form.spec.ts`
- **Test primero (rojo):**
  - Caso: mientras se guarda, el botón muestra "Guardando..." y está deshabilitado, para evitar envíos dobles con Enter.
  - Ejemplo de código del test:

    ```ts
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
    ```

  - Comando: `cd packages/web-admin && npx playwright test e2e/dish-form.spec.ts -g "mientras guarda"`
- **Código (verde):** `[disabled]="loading()"` y `[attr.aria-busy]="loading()"` en el botón de enviar.
- **Refactor:** ninguno.

### T12 — Auditoría automática WCAG 2.2 AA con axe

- **Duración estimada:** 10 min
- **Proyecto y ficheros:** web-admin. Nuevo `packages/web-admin/e2e/dish-form.a11y.spec.ts`, ficheros que señale la auditoría
- **Test primero (rojo):**
  - Caso: axe no encuentra infracciones WCAG 2.0, 2.1 y 2.2 de nivel A y AA en el formulario, ni vacío ni con errores visibles.
  - Ejemplo de código del test:

    ```ts
    import { test, expect } from '@playwright/test'
    import AxeBuilder from '@axe-core/playwright'
    import { loginAsAdmin } from './helpers/auth'

    const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

    test('el formulario de platos no tiene infracciones WCAG 2.2 AA', async ({ page }) => {
        await loginAsAdmin(page)
        await page.goto('/restaurants/rest-1/dishes/new')
        const empty = await new AxeBuilder({ page }).include('main').withTags(TAGS).analyze()
        expect(empty.violations).toEqual([])

        await page.getByRole('button', { name: 'Guardar' }).press('Enter')
        const withErrors = await new AxeBuilder({ page }).include('main').withTags(TAGS).analyze()
        expect(withErrors.violations).toEqual([])
    })
    ```

  - Comando: `cd packages/web-admin && npx playwright test e2e/dish-form.a11y.spec.ts`
- **Código (verde):** corregir las infracciones que queden dentro del formulario. Se espera al menos el contraste de `--text-muted` (2,8:1) en placeholders y el enlace de volver: usar `--text-secondary` (unos 5,4:1) en esos elementos del formulario. Si las correcciones no caben en 10 minutos, crear una tarea por infracción.
- **Refactor:** ninguno.

### T13 — El modo edición conserva la accesibilidad

- **Duración estimada:** 5 min
- **Proyecto y ficheros:** web-admin. `packages/web-admin/e2e/dish-form.spec.ts`
- **Test primero (rojo):**
  - Caso: al editar "Pizza Margarita", el `h1` es "Editar plato", los campos están rellenos y el orden de tabulación es el mismo que en creación.
  - Ejemplo de código del test:

    ```ts
    test('el modo edición es accesible', async ({ page }) => {
        await page.goto('/restaurants/rest-1/dishes')
        const editHref = await page.getByRole('row', { name: /Pizza Margarita/ })
            .getByRole('link', { name: /Editar/ }).getAttribute('href')
        await page.goto(editHref!)
        await expect(page.getByRole('heading', { level: 1, name: 'Editar plato' })).toBeVisible()
        await expect(page.getByLabel('Nombre del plato')).toHaveValue('Pizza Margarita')
    })
    ```

  - Comando: `cd packages/web-admin && npx playwright test e2e/dish-form.spec.ts -g "edición"`
- **Código (verde):** probablemente ninguno en el formulario. El test necesita que el enlace de editar del listado (`dish-list.component.html`) tenga nombre accesible: añadir `[attr.aria-label]="'Editar ' + d.name"` al enlace con el icono, y `'Eliminar ' + d.name` al botón de borrar.
- **Refactor:** extraer la comprobación del orden de tabulación de T5 a una función `expectTabOrder(page)` y reutilizarla aquí.

### T14 — Vídeo de aceptación solo con teclado

- **Duración estimada:** 10 min
- **Proyecto y ficheros:** web-admin. Nuevo `packages/web-admin/e2e/dish-form-keyboard.video.spec.ts`, `packages/web-admin/playwright.config.ts`
- **Test primero (rojo):**
  - Caso: un test que recorre el formulario solo con `page.keyboard`, sin `click`, `fill` ni `selectOption`, con pausas entre acciones, y deja el vídeo en `e2e/videos/dish-form-keyboard.webm`. Pasos:
    1. Tab al enlace de salto y Enter.
    2. Tab hasta "Guardar" sin rellenar nada (nombre vacío, precio 0) y Enter: se ven los errores y el foco vuelve al nombre.
    3. Tab hasta el selector de ingrediente, flecha abajo para elegir "Tomate", Tab, cantidad 2, Tab y Enter: el ingrediente aparece.
    4. Tab hasta "Eliminar Tomate (kg)" y Enter: el ingrediente desaparece y el foco vuelve al selector.
    5. Shift+Tab hasta el nombre y rellenar los datos correctos: nombre, precio 9,5, categoría "Entrante" con flechas, "Disponible: Sí" y descripción.
    6. Tab hasta "Guardar" y Enter: se vuelve al listado y aparece el plato nuevo.
  - Ejemplo de código del test:

    ```ts
    import { test, expect } from '@playwright/test'
    import { loginAsAdmin } from './helpers/auth'

    const DISH_NAME = `Ensalada de la huerta ${Date.now()}`
    const pause = (page: import('@playwright/test').Page) => page.waitForTimeout(500)

    test.use({ video: { mode: 'on', size: { width: 1280, height: 800 } }, viewport: { width: 1280, height: 800 },
               launchOptions: { slowMo: 300 } })

    test('uso completo del formulario de platos solo con teclado', async ({ page }) => {
        await loginAsAdmin(page)
        await page.goto('/restaurants/rest-1/dishes/new')
        const kb = page.keyboard
        const tab = async (times = 1) => { for (let i = 0; i < times; i++) { await kb.press('Tab'); await pause(page) } }

        await tab(); await kb.press('Enter'); await pause(page)               // saltar al contenido
        await tab(11); await kb.press('Enter'); await pause(page)            // Guardar con datos incorrectos
        await expect(page.getByLabel('Nombre del plato')).toBeFocused()
        await expect(page.getByRole('alert')).toBeVisible()

        await tab(5); await kb.press('ArrowDown'); await pause(page)         // ingrediente
        await tab(); await kb.press('Control+A'); await kb.type('2', { delay: 150 })
        await tab(); await kb.press('Enter'); await pause(page)              // añadir
        await expect(page.getByRole('listitem').filter({ hasText: 'Tomate' })).toBeVisible()
        // ... eliminar, rellenar datos correctos y guardar, con las mismas teclas
        await expect(page).toHaveURL(/\/restaurants\/rest-1\/dishes$/)
        await expect(page.getByText(DISH_NAME)).toBeVisible()
    })

    test.afterEach(async ({ page }, info) => {
        await page.close()
        await page.video()?.saveAs('e2e/videos/dish-form-keyboard.webm')
    })
    ```

  - Comando: `cd packages/web-admin && npx playwright test e2e/dish-form-keyboard.video.spec.ts`
  - El número exacto de Tabs de cada paso se ajusta al orden comprobado en T5. Si "Tomate" no es la primera opción del selector, pulsar ArrowDown hasta que el valor seleccionado lo sea.
- **Código (verde):** ninguno en la aplicación; las tareas anteriores lo cubren. Si el test falla, el fallo indica una interacción de teclado que no funciona.
- **Refactor:** limpieza de datos: en `afterAll`, borrar por API el plato creado (`DELETE /api/v1/restaurants/rest-1/dishes/:id`, buscándolo por `DISH_NAME`) para que el test se pueda repetir.
- **Comprobación adicional:** `grep -nE "\.click\(|\.fill\(|selectOption" e2e/dish-form-keyboard.video.spec.ts` no devuelve nada.

### T15 — Verificación de extremo a extremo

- **Duración estimada:** 10 min
- **Proyecto y ficheros:** web-admin.
- **Test primero (rojo):** no aplica; es la comprobación final.
- **Código (verde):** ninguno. Pasos:

  ```bash
  npm run seed                                   # datos conocidos (borra los datos actuales)
  npm run build -w @resttek/web-admin
  cd packages/web-admin && npx playwright test   # todos los specs de e2e
  ls -la e2e/videos/dish-form-keyboard.webm
  ```

  - Reproducir el vídeo y comprobar que se ven: el foco en cada paso, los errores con datos incorrectos, el ingrediente añadido y eliminado, y el guardado correcto con vuelta al listado.
  - Prueba manual en el navegador sin ratón: crear y editar un plato en `http://localhost:4200`.
  - Nota: los tests que envían datos reales (T4) crean platos; confirmar que se limpian o que `npm run seed` deja la base en su estado inicial.
- **Refactor:** ninguno.

## Criterios de aceptación

- [ ] (parcial) El formulario se puede completar y enviar solo con el teclado, tanto en creación como en edición.
- [x] El orden de tabulación sigue el orden visual: volver, nombre, precio, categoría, disponible, descripción, ingrediente, cantidad, añadir ingrediente, cancelar y guardar.
- [x] Todos los elementos interactivos muestran un foco visible de al menos 2 px con contraste suficiente sobre el fondo.
- [x] Cada campo tiene una etiqueta visible asociada, y los botones de solo icono tienen nombre accesible.
- [x] Con datos incorrectos, cada error aparece en español junto a su campo, el campo se marca con `aria-invalid`, el foco va al primer error y un mensaje con `role="alert"` resume los errores.
- [x] Añadir y eliminar ingredientes funciona con el teclado, se anuncia en una región `role="status"` y el foco no se pierde.
- [x] El botón de eliminar ingrediente mide al menos 24×24 px.
- [x] Existe un enlace "Saltar al contenido principal" como primer elemento enfocable de `web-admin`.
- [x] `@axe-core/playwright` no encuentra infracciones WCAG 2.2 A ni AA en el formulario, vacío y con errores.
- [x] Se genera `packages/web-admin/e2e/videos/dish-form-keyboard.webm`, grabado con Playwright usando solo el teclado y con pausas entre acciones, que muestra: guardado con datos incorrectos y sus errores, ingrediente añadido y eliminado, y guardado correcto del plato.
- [x] `npm run build -w @resttek/web-admin` compila y todos los tests de Playwright pasan.

## Decisiones tomadas por el modelo

Decisiones que el modelo ha tomado sin preguntar, para que el usuario pueda corregirlas.

- **Playwright como herramienta de TDD del frontal:** `web-admin` no tiene runner de tests y el criterio de aceptación ya exige Playwright. Alternativa descartada: configurar además un runner unitario de Angular.
- **Chrome del sistema (`/bin/google-chrome`), configurable con `CHROME_PATH`:** evita descargar los navegadores de Playwright. Alternativa descartada: `npx playwright install chromium`, más portable pero con descarga adicional.
- **Sesión iniciada por API e inyectada en `localStorage`:** el vídeo empieza directamente en el formulario. Alternativa descartada: iniciar sesión con el formulario de login dentro del vídeo.
- **Validación en el cliente con mensajes en español:** la API devuelve un único error en inglés. Alternativa descartada: cambiar los mensajes de la API.
- **`novalidate` en el `<form>`:** los mensajes nativos del navegador no son consistentes ni aparecen en el vídeo. Se usan mensajes propios accesibles.
- **Enlace de salto en todo el layout de `web-admin`:** sin él, llegar al formulario con el teclado obliga a recorrer toda la barra lateral (WCAG 2.4.1). Afecta a todas las páginas de `web-admin`, no solo al formulario.
- **"Cancelar" como enlace y no como botón:** navega a otra página.
- **El foco vuelve al selector de ingrediente tras eliminar uno:** es el siguiente paso natural y evita que el foco se pierda. Alternativa descartada: enfocar el ingrediente anterior de la lista.
- **Retraso del vídeo con `slowMo: 300` y pausas de 500 ms:** suficiente para seguir cada acción sin alargar demasiado el vídeo.
- **El vídeo se guarda en `packages/web-admin/e2e/videos/` y se excluye de git:** es un artefacto generado.
- **Corregir el contraste solo dentro del formulario:** el cambio global de `--text-muted` afecta a toda la aplicación (ver dudas).

## Dudas abiertas

Preguntas que necesitan respuesta del usuario antes o durante la implementación.

- [ ] ¿El vídeo debe guardarse en el repositorio, o basta con generarlo en local o como artefacto de CI? El plan lo excluye de git.
- [ ] ¿Corregimos el contraste de `--text-muted` (2,8:1, por debajo del 4,5:1 exigido) en todo el tema de `web-admin`, o solo en este formulario?
- [ ] ¿Aplicamos los mismos cambios a los demás formularios de `web-admin` (ingredientes, empleados y restaurante), que probablemente tienen los mismos problemas?
- [ ] ¿Los tests de Playwright deben ejecutarse en CI? Si es así, habrá que descargar el navegador de Playwright, porque el runner de CI no tendrá `/bin/google-chrome`.
- [ ] ¿Hace falta una revisión con un lector de pantalla real (NVDA, Orca o VoiceOver), además de la prueba con teclado y la auditoría automática?
- [ ] El vídeo de 1280×800 con unas 40 acciones durará alrededor de 1 minuto. ¿Te sirve esa duración, o prefieres un ritmo más lento?

## Resultado de la implementación

**Tareas:** 15 de 15 implementadas (T1–T15). Todas las tareas tienen su test; T5 y T1 pasaron al primer intento porque el comportamiento ya existía, y se conservan como regresión.

**Tests añadidos:**
- `packages/web-admin/e2e/dish-form.spec.ts`: 14 tests end-to-end.
- `packages/web-admin/e2e/dish-form.a11y.spec.ts`: 1 auditoría axe WCAG 2.2 A/AA (formulario vacío y con errores).
- `packages/web-admin/e2e/dish-form-keyboard.video.spec.ts`: recorrido completo solo con teclado, que genera `e2e/videos/dish-form-keyboard.webm`.

**Resultado de las comprobaciones:**
- `npx playwright test` (web-admin): 15/15 pasan.
- `npm run build -w @resttek/web-admin`: compila sin errores.
- `npx vitest run` (API): 88/88 pasan. No se ha tocado la API.
- `tsc --noEmit` de la API: 12 errores previos en `src/scripts/seed.ts`, ajenos a este plan.

**Cambios principales:**
- Shell: enlace "Saltar al contenido principal" y `<main id="main-content" tabindex="-1">`.
- Formulario: `h1`/`h2`, `<label for>` en todos los campos, `<form ngSubmit novalidate>`, botones y enlaces reales, validación con `aria-invalid`/`aria-describedby`, foco al primer error, `role="alert"`, errores de la API traducidos al campo, ingredientes en `ul/li` con región `role="status"`, botón de eliminar de 24×24 px, y botón deshabilitado mientras guarda.
- Estilos globales: se quitan `outline: none` y se añade `:focus-visible`.
- Listado de platos: nombres accesibles en editar y eliminar.

**Criterios de aceptación:** cumplidos salvo el primero, marcado como parcial. Se han probado crear un plato solo con teclado (en el vídeo) y la navegación y el orden de tabulación en edición, pero **no el guardado en modo edición**.

**Desviaciones respecto al plan:**
1. **ffmpeg de Playwright:** grabar vídeo requiere su binario, que no estaba en el sistema. Se descargó con `npx playwright install ffmpeg` (2,2 MB). El plan solo evitaba descargar navegadores.
2. **Espera en `beforeEach`:** los tests esperan a que aparezca "Nuevo plato". Sin esa espera, el primer Tab se perdía durante la carga.
3. **Test de Enter (T4):** intercepta la petición POST con `page.route` en lugar de crear un plato real.
4. **Orden de tabulación en edición:** los botones "Eliminar" de las fichas de ingredientes se incluyen en la lista esperada.
5. **`launchOptions` del vídeo:** se repite `executablePath`, porque `test.use` sustituye el objeto completo y el test no encontraría Chrome.
6. **Timeout del vídeo:** 120 s, porque con `slowMo` y pausas el recorrido dura unos 44 s.
7. **Contraste:** axe solo marcó el rojo de los errores (4,41–4,47:1). Se usa `#f87171` dentro del formulario, sin tocar `--red` global. El `--text-muted` del enlace de volver no aparece como infracción (no tiene texto), así que no se cambia.
8. **`npm run seed` no se ha ejecutado:** borra todas las tablas y el plan lo incluía en T15. Los tests se han ejecutado sobre los datos sembrados que ya había. Conviene ejecutarlo antes de una nueva ejecución limpia si se quiere partir de cero.

**Pendiente de revisión humana:**
- Ver el vídeo `e2e/videos/dish-form-keyboard.webm`: no se ha inspeccionado visualmente.
- Las seis dudas abiertas siguen abiertas; ninguna bloqueaba la implementación.
- No hay commits.
