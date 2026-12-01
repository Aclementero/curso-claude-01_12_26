import { Router } from 'express'
import { DishController } from '@controllers/dish.controller.js'
import { dbConfig } from '@config/database.js'
import { SqliteDishRepository } from '@repositories/dish.repository.js'
import { DishService } from '@services/dish.service.js'
import { authenticate, authorize, restrictToOwnRestaurant } from '@shared/infrastructure/http/middlewares.js'

const dishRepository = new SqliteDishRepository(dbConfig)
const dishService = new DishService(dishRepository)
const dishController = new DishController(dishService)

const router = Router({ mergeParams: true })

router.use(authenticate, restrictToOwnRestaurant('restaurantId'))

router.post('/', authorize(['admin', 'manager']), dishController.create)
router.get('/', authorize(['admin', 'manager', 'camarero', 'cocinero']), dishController.getAll)
router.get('/:id', authorize(['admin', 'manager', 'camarero', 'cocinero']), dishController.getById)
router.put('/:id', authorize(['admin', 'manager']), dishController.update)
router.delete('/:id', authorize(['admin', 'manager']), dishController.delete)

export default router
