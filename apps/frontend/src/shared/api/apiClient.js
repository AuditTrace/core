const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'

class ApiError extends Error {
  constructor({ code, message, status = null, details }) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
    this.details = details
  }
}

function buildUrl(path, query) {
  const origin = globalThis.location?.origin ?? 'http://localhost'
  const base = new URL(API_BASE_URL, origin)
  const basePath = base.pathname.replace(/\/+$/, '')
  const requestPath = String(path).replace(/^\/+/, '')
  const url = new URL(`${basePath}/${requestPath}`, base.origin)

  if (query instanceof URLSearchParams) {
    query.forEach((value, key) => url.searchParams.append(key, value))
  } else if (query && typeof query === 'object') {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) {
        continue
      }

      for (const entry of Array.isArray(value) ? value : [value]) {
        url.searchParams.append(key, String(entry))
      }
    }
  }

  return url
}

async function request(method, path, { query, body, signal, headers } = {}) {
  const requestHeaders = new Headers({ Accept: 'application/json' })
  if (headers) {
    new Headers(headers).forEach((value, name) =>
      requestHeaders.set(name, value),
    )
  }
  const options = { method, headers: requestHeaders, signal }

  if (body !== undefined) {
    requestHeaders.set('Content-Type', 'application/json')
    options.body = JSON.stringify(body)
  }

  let response
  try {
    response = await fetch(buildUrl(path, query), options)
  } catch {
    if (signal?.aborted) {
      throw new ApiError({
        code: 'REQUEST_ABORTED',
        message: 'The request was canceled.',
      })
    }

    throw new ApiError({
      code: 'NETWORK_ERROR',
      message: 'The API could not be reached.',
    })
  }

  if (response.status === 204) {
    return null
  }

  let responseText
  try {
    responseText = await response.text()
  } catch {
    if (signal?.aborted) {
      throw new ApiError({
        code: 'REQUEST_ABORTED',
        message: 'The request was canceled.',
      })
    }

    throw new ApiError({
      code: 'RESPONSE_READ_ERROR',
      message: 'The API response could not be read.',
      status: response.status,
    })
  }
  if (responseText.length === 0) {
    if (!response.ok) {
      throw new ApiError({
        code: 'HTTP_ERROR',
        message: `The request failed with status ${response.status}.`,
        status: response.status,
      })
    }

    return null
  }

  let payload
  try {
    payload = JSON.parse(responseText)
  } catch {
    throw new ApiError({
      code: 'UNEXPECTED_RESPONSE',
      message: 'The API returned an unreadable response.',
      status: response.status,
    })
  }

  if (!response.ok) {
    const apiError = payload?.error
    if (apiError && typeof apiError === 'object') {
      throw new ApiError({
        code: typeof apiError.code === 'string' ? apiError.code : 'HTTP_ERROR',
        message:
          typeof apiError.message === 'string'
            ? apiError.message
            : `The request failed with status ${response.status}.`,
        status: response.status,
        details: apiError.details,
      })
    }

    throw new ApiError({
      code: 'HTTP_ERROR',
      message: `The request failed with status ${response.status}.`,
      status: response.status,
    })
  }

  if (
    !payload ||
    typeof payload !== 'object' ||
    !Object.hasOwn(payload, 'data')
  ) {
    throw new ApiError({
      code: 'UNEXPECTED_RESPONSE',
      message: 'The API response does not match the expected envelope.',
      status: response.status,
    })
  }

  return payload.data
}

const apiClient = {
  request,
  get: (path, options) => request('GET', path, options),
  post: (path, body, options = {}) =>
    request('POST', path, { ...options, body }),
  patch: (path, body, options = {}) =>
    request('PATCH', path, { ...options, body }),
  put: (path, body, options = {}) => request('PUT', path, { ...options, body }),
  delete: (path, options = {}) => request('DELETE', path, options),
}

export { ApiError, apiClient }
