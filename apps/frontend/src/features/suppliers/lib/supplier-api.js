async function request(path, options = {}) {
  let response
  try {
    response = await fetch(`/api${path}`, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new Error(
      'API indisponível. Verifique a conexão e tente novamente.',
      { cause: error },
    )
  }
  const payload = await response.json()

  if (!response.ok) {
    const messages = {
      CONFLICT: 'A operação conflita com os vínculos existentes.',
      INTERNAL_ERROR: 'Ocorreu um erro ao processar a solicitação.',
      NOT_FOUND: 'Fornecedor ou relação não encontrado.',
      VALIDATION_ERROR: 'Confira os dados informados e tente novamente.',
    }
    const error = new Error(
      messages[payload.error?.code] ?? 'Não foi possível concluir a operação.',
    )
    error.code = payload.error?.code
    error.status = response.status
    throw error
  }

  return payload.data
}

const supplierApi = {
  addDependency: (supplierId, relatedSupplierId) =>
    request(`/suppliers/${supplierId}/dependencies`, {
      method: 'POST',
      body: JSON.stringify({ relatedSupplierId }),
    }),
  analyzeDependencies: (supplierId) =>
    request(`/suppliers/${supplierId}/dependency-analysis`),
  create: (supplier) =>
    request('/suppliers', {
      method: 'POST',
      body: JSON.stringify(supplier),
    }),
  delete: (supplierId) =>
    request(`/suppliers/${supplierId}`, { method: 'DELETE' }),
  list: () => request('/suppliers'),
  recordAssessment: (supplierId, assessment) =>
    request(`/suppliers/${supplierId}/security-assessments`, {
      method: 'POST',
      body: JSON.stringify(assessment),
    }),
  removeDependency: (supplierId, relatedSupplierId) =>
    request(`/suppliers/${supplierId}/dependencies/${relatedSupplierId}`, {
      method: 'DELETE',
    }),
  riskChecks: (supplierId) =>
    request(`/suppliers/${supplierId}/risk-checks`, { method: 'POST' }),
  update: (supplierId, supplier) =>
    request(`/suppliers/${supplierId}`, {
      method: 'PATCH',
      body: JSON.stringify(supplier),
    }),
}

export { supplierApi }
