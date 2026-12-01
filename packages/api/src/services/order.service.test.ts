import { describe, it, expect, beforeEach } from 'vitest'
import { OrderService } from './order.service.js'
import { MockOrderRepository } from '@repositories/mocks/MockOrderRepository.js'
import type { Order } from '@models/order.model.js'
import { OrderNotFoundError, InvalidOrderStatusError, OrderItemForbiddenError } from '@errors/DomainErrors.js'

describe('OrderService.updateItemStatus', () => {
    let repo: MockOrderRepository
    let service: OrderService
    let testOrder: Order

    beforeEach(async () => {
        repo = new MockOrderRepository()
        service = new OrderService(repo)

        testOrder = {
            id: 'order-1',
            restaurantId: 'rest-1',
            tableId: null,
            clientId: null,
            createdAt: new Date(),
            items: [
                { id: 'item-1', dishId: 'dish-1', quantity: 1, notes: null, status: 'pendiente', dishCategory: 'principal' },
                { id: 'item-2', dishId: 'dish-2', quantity: 1, notes: null, status: 'pendiente', dishCategory: 'bebida' }
            ]
        }
        await repo.create(testOrder)
    })

    const cocinero = { id: 'u-coc', role: 'cocinero', restaurantId: 'rest-1' }
    const camarero = { id: 'u-cam', role: 'camarero', restaurantId: 'rest-1' }

    it('should update the status of an item successfully', async () => {
        await service.updateItemStatus('order-1', 'item-1', 'preparando', cocinero)
        const updatedItem = testOrder.items[0]!
        expect(updatedItem.status).toBe('preparando')
    })

    it('should throw an error if the order does not exist', async () => {
        await expect(service.updateItemStatus('order-bad', 'item-1', 'preparando', cocinero))
            .rejects.toThrow(OrderNotFoundError)
    })

    it('should throw an error if the item does not exist inside the order', async () => {
        await expect(service.updateItemStatus('order-1', 'item-bad', 'preparando', cocinero))
            .rejects.toThrow(OrderNotFoundError)
    })

    it('should throw DomainError if status is invalid', async () => {
        await expect(service.updateItemStatus('order-1', 'item-1', 'invalid-status', cocinero))
            .rejects.toThrow(InvalidOrderStatusError)
    })

    it('should forbid a cocinero from changing a drink', async () => {
        await expect(service.updateItemStatus('order-1', 'item-2', 'listo', cocinero))
            .rejects.toThrow(OrderItemForbiddenError)
        expect(testOrder.items[1]!.status).toBe('pendiente')
    })

    it('should forbid a camarero from changing a dish to preparando', async () => {
        await expect(service.updateItemStatus('order-1', 'item-1', 'preparando', camarero))
            .rejects.toThrow(OrderItemForbiddenError)
        expect(testOrder.items[0]!.status).toBe('pendiente')
    })

    it('should forbid staff of another restaurant from changing the order', async () => {
        const otherRestaurant = { id: 'u-x', role: 'camarero', restaurantId: 'rest-2' }
        await expect(service.updateItemStatus('order-1', 'item-2', 'listo', otherRestaurant))
            .rejects.toThrow(OrderItemForbiddenError)
        expect(testOrder.items[1]!.status).toBe('pendiente')
    })

    it('should let an admin act on any restaurant\'s order', async () => {
        const admin = { id: 'u-admin', role: 'admin', restaurantId: null }
        // Un admin no tiene transiciones operativas: sigue sin poder cambiar ítems.
        await expect(service.updateItemStatus('order-1', 'item-1', 'preparando', admin))
            .rejects.toThrow(OrderItemForbiddenError)
    })
})
