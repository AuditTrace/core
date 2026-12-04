// Provisional numeric(12,2) bounds, mirrored by backend validation.
export const MIN_AMOUNT_CENTS = 1
export const MAX_AMOUNT_CENTS = 999_999_999_999

export function parseBrlToCents(value) {
  if (typeof value !== 'string') throw new Error('Informe um valor em reais.')
  const amount = value.trim()
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(amount)) {
    throw new Error('Informe o valor em reais, por exemplo 125,00.')
  }

  const [whole, fraction = ''] = amount.split(',')
  const cents =
    BigInt(whole.replaceAll('.', '')) * 100n +
    BigInt(fraction.padEnd(2, '0') || '0')
  if (cents < BigInt(MIN_AMOUNT_CENTS) || cents > BigInt(MAX_AMOUNT_CENTS)) {
    throw new Error('O valor deve estar entre R$ 0,01 e R$ 9.999.999.999,99.')
  }

  return Number(cents)
}

export function centsToBrlInput(cents) {
  if (!Number.isSafeInteger(cents) || cents < 0) {
    throw new Error('Valor em centavos inválido.')
  }
  return `${Math.trunc(cents / 100)},${String(cents % 100).padStart(2, '0')}`
}

export function formatBrl(cents) {
  const [whole, fraction] = centsToBrlInput(cents).split(',')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `R$ ${grouped},${fraction}`
}
