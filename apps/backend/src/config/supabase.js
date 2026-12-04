import { createClient } from '@supabase/supabase-js'
import { isIP } from 'node:net'

let supabaseClient

function getSupabaseClient() {
  if (supabaseClient) {
    return supabaseClient
  }

  const supabaseUrl = process.env.SUPABASE_URL?.trim()
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()

  let parsedUrl
  try {
    parsedUrl = new URL(supabaseUrl)
  } catch {
    throw createUnavailableError()
  }

  if (!parsedUrl.hostname || !serviceRoleKey?.trim()) {
    throw createUnavailableError()
  }

  const hostname = parsedUrl.hostname.toLowerCase()
  const normalizedHostname =
    hostname.startsWith('[') && hostname.endsWith(']')
      ? hostname.slice(1, -1)
      : hostname
  const ipVersion = isIP(normalizedHostname)
  const isLoopback =
    normalizedHostname === 'localhost' ||
    (ipVersion === 4 && Number(normalizedHostname.split('.')[0]) === 127) ||
    (ipVersion === 6 && normalizedHostname === '::1')

  if (
    parsedUrl.protocol !== 'https:' &&
    !(parsedUrl.protocol === 'http:' && isLoopback)
  ) {
    throw createUnavailableError()
  }

  try {
    supabaseClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        detectSessionInUrl: false,
        persistSession: false,
      },
    })
  } catch {
    throw createUnavailableError()
  }

  return supabaseClient
}

function createUnavailableError() {
  const error = new Error('Supabase is not configured for this server.')
  error.code = 'SUPABASE_UNAVAILABLE'
  error.statusCode = 503
  error.publicMessage = 'The persistence service is not configured.'
  error.expose = true
  return error
}

export { getSupabaseClient }
