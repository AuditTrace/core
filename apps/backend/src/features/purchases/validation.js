// Provisional purchase limits: PostgreSQL numeric(12,2), positive amounts only.
export const MIN_AMOUNT_CENTS = 1
export const MAX_AMOUNT_CENTS = 999_999_999_999

export function purchaseError(code, message, details) {
  return Object.assign(new Error(message), { code, details })
}

export function requireOpaqueId(value, field) {
  if (
    typeof value !== 'string' ||
    value.length === 0 ||
    value.trim() !== value
  ) {
    throw purchaseError(
      'VALIDATION_ERROR',
      `${field} deve ser um identificador sem espaços nas extremidades.`,
    )
  }
  return value
}

export function requireAmountCents(value) {
  if (
    !Number.isSafeInteger(value) ||
    value < MIN_AMOUNT_CENTS ||
    value > MAX_AMOUNT_CENTS
  ) {
    throw purchaseError(
      'VALIDATION_ERROR',
      `O valor deve estar entre ${MIN_AMOUNT_CENTS} e ${MAX_AMOUNT_CENTS} centavos.`,
    )
  }
  return value
}

export function optionalDescription(value, field) {
  if (value === undefined || value === null) return null
  if (typeof value !== 'string') {
    throw purchaseError('VALIDATION_ERROR', `${field} deve ser um texto.`)
  }
  return value.trim() || null
}
