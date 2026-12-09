import { useEffect, useState } from 'react'

/**
 * Re-render on a slow cadence and whenever the tab becomes visible again.
 *
 * The curated collections rotate on an hourly backend bucket, so Home uses
 * this tick to refetch after the bucket changes instead of requiring a reload.
 */
export function useRotationTick(intervalMs = 30 * 60 * 1000) {
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => setTick((value) => value + 1), intervalMs)
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        setTick((value) => value + 1)
      }
    }

    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [intervalMs])

  return tick
}
