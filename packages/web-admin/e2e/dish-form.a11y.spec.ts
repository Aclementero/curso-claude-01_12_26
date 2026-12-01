import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { loginAsAdmin } from './helpers/auth'

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

test('el formulario de platos no tiene infracciones WCAG 2.2 AA', async ({ page }) => {
    await loginAsAdmin(page)
    await page.goto('/restaurants/rest-1/dishes/new')
    await expect(page.getByRole('heading', { level: 1, name: 'Nuevo plato' })).toBeVisible()

    const empty = await new AxeBuilder({ page }).include('main').withTags(TAGS).analyze()
    expect(empty.violations).toEqual([])

    await page.getByRole('button', { name: 'Guardar' }).press('Enter')
    const withErrors = await new AxeBuilder({ page }).include('main').withTags(TAGS).analyze()
    expect(withErrors.violations).toEqual([])
})
