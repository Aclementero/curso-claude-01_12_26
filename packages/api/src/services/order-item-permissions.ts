import type { OrderStatusType } from '@models/order.model.js'

type Transition = [from: OrderStatusType, to: OrderStatusType]

// Transiciones que cada rol puede aplicar, según la categoría del plato.
// Coinciden con los botones de las vistas de web-empleados:
//   cocina: pendiente → preparando → listo (solo platos, no bebidas)
//   barra:  pendiente → listo              (solo bebidas)
//   salón:  listo → entregado              (cualquier ítem)
const KITCHEN_TRANSITIONS: Transition[] = [
    ['pendiente', 'preparando'],
    ['preparando', 'listo'],
]

const BAR_TRANSITIONS: Transition[] = [
    ['pendiente', 'listo'],
    ['listo', 'entregado'],
]

const DELIVERY_TRANSITIONS: Transition[] = [
    ['listo', 'entregado'],
]

export interface ItemForPermission {
    status: OrderStatusType
    dishCategory?: string | undefined
}

const isDrink = (category?: string): boolean => category?.toLowerCase() === 'bebida'

/**
 * Indica si un rol puede pasar un ítem de `item.status` a `to`.
 * Los gerentes pueden aplicar cualquier transición; el resto solo las de su tarea.
 */
export function canChangeItemStatus(role: string | undefined, item: ItemForPermission, to: OrderStatusType): boolean {
    if (role === 'manager') return true

    const drink = isDrink(item.dishCategory)
    let allowed: Transition[]

    if (role === 'cocinero') {
        allowed = drink ? [] : KITCHEN_TRANSITIONS
    } else if (role === 'camarero') {
        allowed = drink ? BAR_TRANSITIONS : DELIVERY_TRANSITIONS
    } else {
        return false
    }

    return allowed.some(([from, next]) => from === item.status && next === to)
}
