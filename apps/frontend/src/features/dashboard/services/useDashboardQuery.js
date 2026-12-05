import { useCallback } from 'react'
import { useApiQuery } from '@/shared/api/useApiQuery'
import { getDashboardSummary } from './dashboardService.js'

export function useDashboardQuery(source, scope) {
  const load = useCallback(
    ({ signal }) => getDashboardSummary({ source, signal }),
    [source],
  )
  return useApiQuery(source ? load : null, scope)
}
