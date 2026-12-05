import { resolve } from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'

const CONTROL_OR_WHITESPACE_RE = /[\s\u0000-\u001f\u007f]/
const INVALID_API_BASE_URL = 'INVALID_API_BASE_URL'
const GENERIC_MESSAGE =
  'VITE_API_BASE_URL must be an absolute https:// URL with exact /api path.'

// Messages never include the received value: it may carry credentials or
// tokens that would otherwise end up in CI logs.
function rejection(message) {
  return Object.assign(new Error(message), { code: INVALID_API_BASE_URL })
}

/**
 * Validates that VITE_API_BASE_URL is an explicit absolute https:// URL
 * pointing directly to the /api base path without pre-normalization tricks,
 * credentials, query strings, or fragments.
 */
function validateApiBaseUrl(rawValue) {
  if (typeof rawValue !== 'string' || rawValue.length === 0) {
    throw rejection('VITE_API_BASE_URL must be configured.')
  }

  if (CONTROL_OR_WHITESPACE_RE.test(rawValue)) {
    throw rejection(
      'VITE_API_BASE_URL must not contain whitespace or control characters.',
    )
  }

  if (!/^https:\/\//i.test(rawValue)) {
    throw rejection('VITE_API_BASE_URL must start with https://.')
  }

  if (rawValue.includes('\\')) {
    throw rejection('VITE_API_BASE_URL must not contain backslashes.')
  }

  if (rawValue.includes('?')) {
    throw rejection('VITE_API_BASE_URL must not contain a query string.')
  }

  if (rawValue.includes('#')) {
    throw rejection('VITE_API_BASE_URL must not contain a fragment.')
  }

  const afterScheme = rawValue.slice('https://'.length)
  const pathStart = afterScheme.indexOf('/')
  if (pathStart <= 0) {
    throw rejection('VITE_API_BASE_URL must include a host and the /api path.')
  }

  const rawAuthority = afterScheme.slice(0, pathStart)
  const rawPath = afterScheme.slice(pathStart)

  if (rawAuthority.includes('@')) {
    throw rejection('VITE_API_BASE_URL must not contain credentials.')
  }

  if (rawPath !== '/api') {
    throw rejection(
      'VITE_API_BASE_URL must use the exact /api path before normalization.',
    )
  }

  let parsed
  try {
    parsed = new URL(rawValue)
  } catch {
    throw rejection('VITE_API_BASE_URL is not a valid URL.')
  }

  if (
    parsed.protocol !== 'https:' ||
    !parsed.hostname ||
    parsed.username ||
    parsed.password ||
    parsed.pathname !== '/api' ||
    parsed.search ||
    parsed.hash
  ) {
    throw rejection(GENERIC_MESSAGE)
  }

  return rawValue
}

const entryPath = process.argv[1]
if (entryPath && import.meta.url === pathToFileURL(resolve(entryPath)).href) {
  try {
    validateApiBaseUrl(process.env.VITE_API_BASE_URL)
  } catch (error) {
    // Only print our own value-free messages; never propagate other errors.
    console.error(
      error?.code === INVALID_API_BASE_URL ? error.message : GENERIC_MESSAGE,
    )
    process.exit(1)
  }
}

export { validateApiBaseUrl }
