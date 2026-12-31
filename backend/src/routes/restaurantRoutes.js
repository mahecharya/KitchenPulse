import { Router } from 'express'
import { getRestaurant, postTransaction } from '../controllers/restaurantController.js'

import { staff, authorize } from '../middleware/staff.js'
const router = Router()
router.use(staff)
router.get('/restaurant', getRestaurant)
router.post('/:action', authorize, postTransaction)
export default router
