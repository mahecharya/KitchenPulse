import { Router } from 'express'
import { getRestaurant, postTransaction } from '../controllers/restaurantController.js'

const router = Router()
router.get('/restaurant', getRestaurant)
router.post('/:action', postTransaction)
export default router
