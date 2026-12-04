import { dashboardDemoData } from '@/features/dashboard/data/dashboardDemoData'

/**
 * Dashboard data source. Replace this explicit demo adapter with the agreed
 * API client when a Dashboard endpoint is implemented; never fall back to
 * these fixtures after an API error.
 */
async function getDashboardSummary() {
  return dashboardDemoData
}

export { getDashboardSummary }
