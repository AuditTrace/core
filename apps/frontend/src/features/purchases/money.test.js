import assert from 'node:assert/strict'
import { test } from 'node:test'
import { centsToBrlInput, formatBrl, parseBrlToCents } from './money.js'

test('converte reais para centavos sem arredondamento binário', () => {
  console.assert(parseBrlToCents('125,00') === 12500)
  assert.equal(parseBrlToCents('125,00'), 12500)
  assert.equal(parseBrlToCents('0,05'), 5)
  assert.equal(parseBrlToCents('1.234,56'), 123456)
  assert.equal(parseBrlToCents('25'), 2500)
  assert.equal(centsToBrlInput(5), '0,05')
  assert.equal(centsToBrlInput(12500), '125,00')
  assert.equal(parseBrlToCents('9.999.999.999,99'), 999_999_999_999)
  assert.equal(formatBrl(999_999_999_999), 'R$ 9.999.999.999,99')
})

test('recusa valores ambíguos, zero, negativos e acima de numeric(12,2)', () => {
  for (const value of [
    '12.50',
    '1,234',
    '-1,00',
    '',
    '0,00',
    '10.000.000.000,00',
  ]) {
    assert.throws(() => parseBrlToCents(value))
  }
})
