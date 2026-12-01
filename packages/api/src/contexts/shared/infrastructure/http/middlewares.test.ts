import { describe, it, expect, vi } from 'vitest'
import type { Request, Response } from 'express'
import { restrictToOwnRestaurant } from './middlewares.js'

const run = (user: any, params: Record<string, string>) => {
    const req = { user, params } as unknown as Request
    const json = vi.fn()
    const res = { status: vi.fn(() => ({ json })) } as unknown as Response
    const next = vi.fn()
    restrictToOwnRestaurant('restaurantId')(req as any, res, next)
    return { next, res }
}

describe('restrictToOwnRestaurant', () => {
    it('calls next when the staff member belongs to the route restaurant', () => {
        const { next } = run({ role: 'cocinero', restaurantId: 'rest-1' }, { restaurantId: 'rest-1' })
        expect(next).toHaveBeenCalledOnce()
    })

    it('responds 403 when the staff member belongs to another restaurant', () => {
        const { next, res } = run({ role: 'manager', restaurantId: 'rest-1' }, { restaurantId: 'rest-2' })
        expect(next).not.toHaveBeenCalled()
        expect(res.status).toHaveBeenCalledWith(403)
    })

    it('lets an admin through any restaurant', () => {
        const { next } = run({ role: 'admin', restaurantId: null }, { restaurantId: 'rest-2' })
        expect(next).toHaveBeenCalledOnce()
    })
})
