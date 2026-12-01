import type { Page } from '@playwright/test'

// Inicia sesión contra la API y deja la sesión en localStorage antes de cargar la app.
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
