import { useCallback, useEffect, useMemo, useState } from 'react'

export function useApiQuery(load, scope) {
  const [version, setVersion] = useState(0)
  const [result, setResult] = useState(null)
  const request = useMemo(
    () => ({ load, scope, version }),
    [load, scope, version],
  )
  const refresh = useCallback(() => setVersion((current) => current + 1), [])

  useEffect(() => {
    if (!request.load) return

    const controller = new AbortController()
    // Strict Mode can clean up its first effect before the request starts.
    queueMicrotask(async () => {
      if (controller.signal.aborted) return
      try {
        const data = await request.load({ signal: controller.signal })
        if (!controller.signal.aborted)
          setResult({ request, status: 'success', data })
      } catch (error) {
        if (!controller.signal.aborted)
          setResult({ request, status: 'error', error })
      }
    })
    return () => controller.abort()
  }, [request])

  return {
    ...(result?.request === request
      ? result
      : { status: load ? 'loading' : 'idle' }),
    refresh,
  }
}
