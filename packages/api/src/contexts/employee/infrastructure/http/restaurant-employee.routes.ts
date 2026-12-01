import { Router } from 'express'
import { employeeController } from '@employee/infrastructure/http/dependencies.js'
import { authenticate, authorize, restrictToOwnRestaurant } from '@shared/infrastructure/http/middlewares.js'

const router = Router({ mergeParams: true })

router.use(authenticate, restrictToOwnRestaurant('restaurantId'))

router.get('/', authorize(['admin']), employeeController.listEmployeesByRestaurant)

export default router
