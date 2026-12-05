import { resolve } from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'

const CONTROL_OR_WHITESPACE_RE = /[\s\u0000-\u001f\u007f]/

/**
 * Validates that VITE_API_BASE_URL is an explicit absolute https:// URL
 * pointing directly to the /api base path without pre-normalization tricks,
 * credentials, query strings, or fragments.
 */
function validateApiBaseUrl(rawValue) {
  if (typeof rawValue !== 'string' || rawValue.length === 0) {
    throw new Error(
      'VITE_API_BASE_URL must be configured as an absolute https:// URL with /api base path.',
    )
  }

  if (CONTROL_OR_WHITESPACE_RE.test(rawValue)) {
    throw new Error(
      'VITE_API_BASE_URL must not contain whitespace or control characters.',
    )
  }

  if (!/^https:\/\//i.test(rawValue)) {
    throw new Error(
      `VITE_API_BASE_URL must start with https:// (received: ${rawValue})`,
    )
  }

  if (
    rawValue.includes('\\') ||
    rawValue.includes('?') ||
    rawValue.includes('#')
  ) {
    throw new Error(
      `VITE_API_BASE_URL must not contain backslashes, query strings, or fragments (received: ${rawValue})`,
    )
  }

  const afterScheme = rawValue.slice('https://'.length)
  const pathStart = afterScheme.indexOf('/')
  if (pathStart <= 0) {
    throw new Error(
      `VITE_API_BASE_URL must include a host and exact /api path (received: ${rawValue})`,
    )
  }

  const rawAuthority = afterScheme.slice(0, pathStart)
  const rawPath = afterScheme.slice(pathStart)

  if (rawAuthority.includes('@')) {
    throw new Error(
      `VITE_API_BASE_URL must not contain credentials (received: ${rawValue})`,
    )
  }

  if (rawPath !== '/api') {
    throw new Error(
      `VITE_API_BASE_URL must use the exact /api path before normalization (received: ${rawValue})`,
    )
  }

  let parsed
  try {
    parsed = new URL(rawValue)
  } catch {
    throw new Error(`Invalid VITE_API_BASE_URL: ${rawValue}`)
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
    throw new Error(
      `VITE_API_BASE_URL must be an absolute https:// URL with exact /api path (received: ${rawValue})`,
    )
  }

  return rawValue
}

const entryPath = process.argv[1]
if (entryPath && import.meta.url === pathToFileURL(resolve(entryPath)).href) {
  try {
    validateApiBaseUrl(process.env.VITE_API_BASE_URL)
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }
}

export { validateApiBaseUrl }
