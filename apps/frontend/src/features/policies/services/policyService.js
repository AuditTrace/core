import { apiClient } from '@/shared/api/apiClient'
import { demoPolicies, withPolicyDetails } from '../data/policyCatalog'

const textFields = ['code', 'name', 'description', 'iso27001Reference']

async function getPolicies({ source, signal }) {
  if (source === 'demo') return demoPolicies

  const policies = await apiClient.get('/policies', { signal })
  const codes = new Set()
  if (!Array.isArray(policies)) throw new Error('Invalid policy catalog.')

  return policies.map((policy) => {
    if (
      !policy ||
      textFields.some(
        (key) => typeof policy[key] !== 'string' || !policy[key].trim(),
      ) ||
      typeof policy.active !== 'boolean' ||
      policy.code !== policy.code.trim() ||
      codes.has(policy.code.toUpperCase())
    ) {
      throw new Error('Invalid policy catalog.')
    }
    codes.add(policy.code.toUpperCase())
    const { code, name, description, iso27001Reference, active } = policy
    return withPolicyDetails({
      code,
      name,
      description,
      iso27001Reference,
      active,
    })
  })
}

export { getPolicies }
