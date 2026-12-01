import { describe, it, expect } from 'vitest'
import { canAccessRestaurant, canViewOrder } from './access-control.js'

const admin = { id: 'a', role: 'admin', restaurantId: null }
const gerente1 = { id: 'g1', role: 'manager', restaurantId: 'rest-1' }
const camarero1 = { id: 'c1', role: 'camarero', restaurantId: 'rest-1' }
const cliente1 = { id: 'cl1', role: 'cliente', restaurantId: null }

describe('canAccessRestaurant', () => {
    it('lets an admin access any restaurant', () => {
        expect(canAccessRestaurant(admin, 'rest-1')).toBe(true)
        expect(canAccessRestaurant(admin, 'rest-2')).toBe(true)
    })

    it('lets staff access only their own restaurant', () => {
        expect(canAccessRestaurant(gerente1, 'rest-1')).toBe(true)
        expect(canAccessRestaurant(camarero1, 'rest-2')).toBe(false)
    })

    it('denies users without a restaurant and missing actors', () => {
        expect(canAccessRestaurant(cliente1, 'rest-1')).toBe(false)
        expect(canAccessRestaurant(undefined, 'rest-1')).toBe(false)
        expect(canAccessRestaurant(gerente1, undefined)).toBe(false)
    })
})

describe('canViewOrder', () => {
    const order = { restaurantId: 'rest-1', clientId: 'cl1' }

    it('lets a client see only their own orders', () => {
        expect(canViewOrder(cliente1, order)).toBe(true)
        expect(canViewOrder({ id: 'cl2', role: 'cliente', restaurantId: null }, order)).toBe(false)
    })

    it('lets staff see orders of their restaurant only', () => {
        expect(canViewOrder(camarero1, order)).toBe(true)
        expect(canViewOrder(camarero1, { restaurantId: 'rest-2', clientId: null })).toBe(false)
    })

    it('lets an admin see any order', () => {
        expect(canViewOrder(admin, { restaurantId: 'rest-2', clientId: null })).toBe(true)
    })

    it('denies anonymous access', () => {
        expect(canViewOrder(undefined, order)).toBe(false)
    })
})
