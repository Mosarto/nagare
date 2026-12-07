import { useEffect, useState } from 'react'

export function useCountdown(seconds: number | null, restartKey: unknown = null): number {
  const [left, setLeft] = useState(seconds ?? 0)

  // biome-ignore lint/correctness/useExhaustiveDependencies: restartKey restarts the countdown on purpose
  useEffect(() => {
    setLeft(seconds ?? 0)
    if (!seconds) return
    const started = Date.now()
    const timer = setInterval(() => {
      const remaining = Math.max(0, seconds - Math.floor((Date.now() - started) / 1000))
      setLeft(remaining)
      if (remaining === 0) clearInterval(timer)
    }, 500)
    return () => clearInterval(timer)
  }, [seconds, restartKey])

  return left
}
