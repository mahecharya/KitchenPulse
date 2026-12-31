import express from 'express'
import { fileURLToPath } from 'node:url'
import restaurantRoutes from './routes/restaurantRoutes.js'
import { handleError } from './middleware/handleError.js'

const app = express()
app.disable('x-powered-by')
app.use((req, res, next) => {
  if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(req.hostname)) return res.sendStatus(403)
  res.set(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' https: data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'",
  )
  next()
})
app.use(express.static(fileURLToPath(new URL('../../frontend/dist/', import.meta.url))))
app.use('/api', express.json({ limit: '64kb' }), (_, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})

app.use('/api', restaurantRoutes)
app.use(handleError)
export default app
