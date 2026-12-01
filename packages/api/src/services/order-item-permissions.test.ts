import { describe, it, expect } from 'vitest'
import { canChangeItemStatus } from './order-item-permissions.js'

const dish = { status: 'pendiente' as const, dishCategory: 'principal' }
const drink = { status: 'pendiente' as const, dishCategory: 'bebida' }

describe('canChangeItemStatus', () => {
    it('lets a cocinero move a dish through preparando and listo', () => {
        expect(canChangeItemStatus('cocinero', dish, 'preparando')).toBe(true)
        expect(canChangeItemStatus('cocinero', { ...dish, status: 'preparando' }, 'listo')).toBe(true)
    })

    it('does not let a cocinero touch drinks', () => {
        expect(canChangeItemStatus('cocinero', drink, 'preparando')).toBe(false)
        expect(canChangeItemStatus('cocinero', { ...drink, status: 'preparando' }, 'listo')).toBe(false)
    })

    it('lets a camarero mark a drink as listo and then entregado', () => {
        expect(canChangeItemStatus('camarero', drink, 'listo')).toBe(true)
        expect(canChangeItemStatus('camarero', { ...drink, status: 'listo' }, 'entregado')).toBe(true)
    })

    it('does not let a camarero prepare or mark dishes as listo', () => {
        expect(canChangeItemStatus('camarero', dish, 'preparando')).toBe(false)
        expect(canChangeItemStatus('camarero', dish, 'listo')).toBe(false)
    })

    it('lets a camarero deliver a dish that is listo', () => {
        expect(canChangeItemStatus('camarero', { ...dish, status: 'listo' }, 'entregado')).toBe(true)
    })

    it('rejects transitions that skip steps for any role', () => {
        expect(canChangeItemStatus('cocinero', dish, 'listo')).toBe(false)
        expect(canChangeItemStatus('camarero', dish, 'entregado')).toBe(false)
    })

    it('lets a manager apply any transition', () => {
        expect(canChangeItemStatus('manager', drink, 'preparando')).toBe(true)
        expect(canChangeItemStatus('manager', dish, 'entregado')).toBe(true)
    })

    it('rejects roles that have no operational task', () => {
        expect(canChangeItemStatus('cliente', dish, 'preparando')).toBe(false)
        expect(canChangeItemStatus('admin', drink, 'listo')).toBe(false)
        expect(canChangeItemStatus(undefined, dish, 'preparando')).toBe(false)
    })
})
