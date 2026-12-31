import { useEffect, useState, useRef } from 'react'
import { getRestaurant } from '../api/restaurant.js'
export function useRestaurant() {
  const [restaurant, setData] = useState(null),
    [offline, status] = useState(false)
  const generation = useRef(0)
  async function refresh() {
    const seq = ++generation.current
    try {
      const data = await getRestaurant()
      if (seq === generation.current) {
        setData(data)
        status(false)
      }
    } catch {
      if (seq === generation.current) status(true)
    }
  }
  useEffect(() => {
    refresh()
    const timer = setInterval(refresh, 5000)
    return () => clearInterval(timer)
  }, [])
  return { restaurant, offline, refresh }
}
