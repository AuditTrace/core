import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildAssessmentDates, dateInputValue } from './assessment-dates.js'

test('avaliação feita hoje usa o instante real em ambos os extremos do dia local', () => {
  for (const now of [
    new Date(2026, 11, 4, 0, 30),
    new Date(2026, 11, 4, 8, 30),
    new Date(2026, 11, 4, 21, 30),
    new Date(2026, 11, 4, 23, 59),
  ]) {
    const dates = buildAssessmentDates(dateInputValue(now), '2027-12-04', now)
    assert.equal(dates.assessedAt, now.toISOString())
    assert.ok(new Date(dates.expiresAt) > now)
  }
})

test('avaliação anterior usa meio-dia local, não meio-dia UTC', () => {
  const now = new Date(2026, 11, 4, 0, 30)
  const dates = buildAssessmentDates('2026-12-03', '2027-12-03', now)
  assert.equal(dates.assessedAt, new Date(2026, 11, 3, 12).toISOString())
  assert.equal(dates.expiresAt, new Date(2027, 11, 3, 23, 59, 59).toISOString())
})
