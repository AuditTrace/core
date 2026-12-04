import { ApiError, apiClient } from '@/shared/api/apiClient'

async function request(operation) {
  try {
    return await operation()
  } catch (error) {
    if (!(error instanceof ApiError) || error.code === 'REQUEST_ABORTED') {
      throw error
    }
    const messages = {
      CONFLICT: 'A operação conflita com os vínculos existentes.',
      INTERNAL_ERROR: 'Ocorreu um erro ao processar a solicitação.',
      NETWORK_ERROR: 'API indisponível. Verifique a conexão e tente novamente.',
      NOT_FOUND: 'Fornecedor ou relação não encontrado.',
      UNEXPECTED_RESPONSE: 'A API retornou uma resposta inesperada.',
      VALIDATION_ERROR: 'Confira os dados informados e tente novamente.',
    }
    throw new ApiError({
      code: error.code,
      message: messages[error.code] ?? 'Não foi possível concluir a operação.',
      status: error.status,
      details: error.details,
    })
  }
}

const supplierApi = {
  addDependency: (supplierId, relatedSupplierId) =>
    request(() =>
      apiClient.post(`/suppliers/${supplierId}/dependencies`, {
        relatedSupplierId,
      }),
    ),
  analyzeDependencies: (supplierId) =>
    request(() =>
      apiClient.get(`/suppliers/${supplierId}/dependency-analysis`),
    ),
  create: (supplier) => request(() => apiClient.post('/suppliers', supplier)),
  delete: (supplierId) =>
    request(() => apiClient.delete(`/suppliers/${supplierId}`)),
  list: () => request(() => apiClient.get('/suppliers')),
  recordAssessment: (supplierId, assessment) =>
    request(() =>
      apiClient.post(
        `/suppliers/${supplierId}/security-assessments`,
        assessment,
      ),
    ),
  removeDependency: (supplierId, relatedSupplierId) =>
    request(() =>
      apiClient.delete(
        `/suppliers/${supplierId}/dependencies/${relatedSupplierId}`,
      ),
    ),
  riskChecks: (supplierId) =>
    request(() => apiClient.post(`/suppliers/${supplierId}/risk-checks`, {})),
  update: (supplierId, supplier) =>
    request(() => apiClient.patch(`/suppliers/${supplierId}`, supplier)),
}

export { supplierApi }
