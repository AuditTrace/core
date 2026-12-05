export function dateInputValue(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function buildAssessmentDates(assessedDay, expiryDay, now = new Date()) {
  const assessedDate =
    assessedDay === dateInputValue(now)
      ? now
      : new Date(`${assessedDay}T12:00:00`)
  const expiryDate = new Date(`${expiryDay}T23:59:59`)
  return {
    assessedAt: assessedDate.toISOString(),
    expiresAt: expiryDate.toISOString(),
  }
}
