export interface Actor {
    id?: string | undefined
    role?: string | undefined
    restaurantId?: string | null | undefined
}

/**
 * Un admin puede operar sobre cualquier restaurante; el resto solo sobre el suyo.
 */
export function canAccessRestaurant(actor: Actor | undefined, restaurantId: string | null | undefined): boolean {
    if (!actor) return false
    if (actor.role === 'admin') return true
    return !!restaurantId && !!actor.restaurantId && actor.restaurantId === restaurantId
}

/**
 * Un cliente solo ve sus propios pedidos; el personal, los del restaurante al que pertenece; el admin, todos.
 */
export function canViewOrder(actor: Actor | undefined, order: { restaurantId: string; clientId: string | null }): boolean {
    if (!actor) return false
    if (actor.role === 'admin') return true
    if (actor.role === 'cliente') return !!order.clientId && order.clientId === actor.id
    return canAccessRestaurant(actor, order.restaurantId)
}
