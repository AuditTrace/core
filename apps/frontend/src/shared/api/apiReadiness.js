import { matchPath } from 'react-router'
import { API_READ_TIMEOUT_MS, ApiError, apiClient } from './apiClient'

const API_READINESS_DEADLINE_MS = 75000
const API_READINESS_RETRY_DELAY_MS = 2000

// Same paths declared in App.jsx; matchPath applies the router's own rules
// (case-insensitive, any number of trailing slashes).
const INTERNAL_ROUTES = [
  '/dashboard',
  '/compras',
  '/fornecedores',
  '/alertas',
  '/auditoria',
  '/politicas-e-padroes',
]

function matchInternalRoute(pathname) {
  return (
    INTERNAL_ROUTES.find((path) => matchPath({ path, end: true }, pathname)) ??
    null
  )
}

function doesRouteRequireApi({
  pathname,
  search = '',
  isIsolatedPurchasesDemo = false,
}) {
  const sourceParam = new URLSearchParams(search).get('fonte')

  switch (matchInternalRoute(pathname)) {
    case '/compras':
      return !isIsolatedPurchasesDemo
    case '/auditoria':
      return sourceParam === 'api'
    case '/dashboard':
    case '/alertas':
    case '/politicas-e-padroes':
      return sourceParam !== 'demo'
    case '/fornecedores':
      return true
    default:
      return false
  }
}

function isRetryableReadinessError(error) {
  if (!error) return false
  if (
    error.code === 'NETWORK_ERROR' ||
    error.code === 'REQUEST_TIMEOUT' ||
    error.code === 'RESPONSE_READ_ERROR'
  ) {
    return true
  }
  return typeof error.status === 'number' && error.status >= 500
}

function waitWithAbort(delayMs, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(
        new ApiError({
          code: 'REQUEST_ABORTED',
          message: 'The request was canceled.',
        }),
      )
      return
    }

    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, delayMs)

    function onAbort() {
      clearTimeout(timer)
      reject(
        new ApiError({
          code: 'REQUEST_ABORTED',
          message: 'The request was canceled.',
        }),
      )
    }

    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

async function waitForApiReady({
  signal,
  deadlineMs = API_READINESS_DEADLINE_MS,
  attemptTimeoutMs = API_READ_TIMEOUT_MS,
  retryDelayMs = API_READINESS_RETRY_DELAY_MS,
  checkHealth = (options) => apiClient.get('/health', options),
} = {}) {
  const deadlineAt = Date.now() + deadlineMs
  let lastError = null

  while (!signal?.aborted) {
    const remainingMs = deadlineAt - Date.now()
    if (remainingMs <= 0) {
      throw (
        lastError ??
        new ApiError({
          code: 'REQUEST_TIMEOUT',
          message:
            'A API de demonstração não respondeu dentro do prazo de inicialização.',
        })
      )
    }

    try {
      const health = await checkHealth({
        timeoutMs: Math.min(attemptTimeoutMs, remainingMs),
        signal,
      })
      if (!health || typeof health !== 'object' || health.status !== 'ok') {
        throw new ApiError({
          code: 'SERVICE_NOT_READY',
          message: 'A API de demonstração ainda está inicializando.',
          status: 503,
        })
      }
      return health
    } catch (error) {
      if (signal?.aborted || error?.code === 'REQUEST_ABORTED') {
        throw error
      }
      if (!isRetryableReadinessError(error)) {
        throw error
      }

      lastError = error
      const remainingAfter = deadlineAt - Date.now()
      if (remainingAfter <= 0) {
        throw lastError
      }

      await waitWithAbort(Math.min(retryDelayMs, remainingAfter), signal)
    }
  }

  throw new ApiError({
    code: 'REQUEST_ABORTED',
    message: 'The request was canceled.',
  })
}

export {
  API_READINESS_DEADLINE_MS,
  API_READINESS_RETRY_DELAY_MS,
  doesRouteRequireApi,
  isRetryableReadinessError,
  matchInternalRoute,
  waitForApiReady,
}
