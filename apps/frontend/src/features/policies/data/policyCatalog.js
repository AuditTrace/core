const policyModules = {
  compras: 'Compras',
  fornecedores: 'Fornecedores',
}

const demoPolicies = [
  {
    code: 'R01',
    name: 'Revalidação de compras alteradas',
    description:
      'Alterações no valor de uma compra aprovada exigem nova aprovação.',
    iso27001Reference: 'Política interna',
    active: true,
    module: 'compras',
    severity: 'high',
    control: 'Impeditivo sobre a aprovação',
    objective: 'Vincular a aprovação ao valor que o aprovador analisou.',
    condition: 'O valor de uma compra já aprovada muda.',
    behavior:
      'A edição invalida a aprovação vigente, devolve a compra ao estado pendente e exige nova aprovação. O fluxo registra alerta e evento de auditoria.',
    evidence:
      'Valores anterior e novo, histórico da aprovação invalidada, alerta e evento da compra.',
    references: ['Governança corporativa', 'Controles internos'],
  },
  {
    code: 'R02',
    name: 'Segregação de funções',
    description:
      'Uma tentativa de aprovar a própria compra é bloqueada e registrada.',
    iso27001Reference: 'ISO/IEC 27001:2022 A.5.3',
    active: true,
    module: 'compras',
    severity: 'critical',
    control: 'Impeditivo sobre a autoaprovação',
    objective: 'Separar a solicitação da decisão de aprovar uma compra.',
    condition: 'O próprio solicitante tenta aprovar sua compra pendente.',
    behavior:
      'A compra permanece pendente. O fluxo registra o alerta e o evento de auditoria antes de responder com conflito (HTTP 409).',
    evidence:
      'Identificação da compra e do ator da tentativa no evento de auditoria, com o alerta correspondente.',
    references: ['Governança corporativa', 'Controles internos'],
  },
  {
    code: 'R03',
    name: 'Avaliação de segurança de fornecedores críticos',
    description:
      'Identifica fornecedor crítico com avaliação de segurança ausente ou vencida.',
    iso27001Reference: 'ISO/IEC 27001:2022 A.5.19',
    active: true,
    module: 'fornecedores',
    severity: 'high',
    control: 'Consultivo',
    objective:
      'Sinalizar lacunas na avaliação de segurança de fornecedores críticos.',
    condition:
      'O fornecedor é crítico e sua avaliação está ausente ou vencida. Os critérios finais de criticidade, suficiência e validade seguem em alinhamento.',
    behavior:
      'A implementação de Fornecedores retorna um achado para análise. O contrato prevê alerta e evidência consultivos.',
    evidence: 'Identificador do fornecedor e situação da avaliação no achado.',
    references: ['Segurança da informação', 'Gestão de riscos de terceiros'],
  },
  {
    code: 'R04',
    name: 'Risco na cadeia de fornecimento',
    description:
      'Identifica riscos diretos e indiretos nas dependências entre fornecedores.',
    iso27001Reference: 'ISO/IEC 27001:2022 A.5.21',
    active: true,
    module: 'fornecedores',
    severity: 'medium',
    control: 'Consultivo',
    objective:
      'Dar visibilidade a riscos que chegam por relações de dependência.',
    condition:
      'A busca em profundidade encontra uma dependência de risco e trata ciclos. Os critérios finais de risco e o sentido das relações seguem em alinhamento.',
    behavior:
      'A análise de Fornecedores retorna achados para avaliação da cadeia. A referência de severidade é moderada; na implementação de Fornecedores, um achado também pode ter severidade alta.',
    evidence:
      'Caminho entre o fornecedor consultado e a dependência de risco, com o nível de risco identificado.',
    references: ['Segurança da informação', 'Gestão de riscos de terceiros'],
  },
]

const policyDetails = new Map(
  demoPolicies.map((policy) => [policy.code, policy]),
)

function withPolicyDetails(policy) {
  return { ...policyDetails.get(policy.code.toUpperCase()), ...policy }
}

function normalizeSearch(value) {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase('pt-BR')
}

function filterPolicies(policies, search, module) {
  const terms = normalizeSearch(search).trim().split(/\s+/)
  return policies.filter((policy) => {
    if (module && policy.module !== module) return false
    const text = normalizeSearch(
      [
        policy.code,
        policy.name,
        policy.description,
        policyModules[policy.module],
      ].join(' '),
    )
    return terms.every((term) => text.includes(term))
  })
}

export { demoPolicies, policyModules, withPolicyDetails, filterPolicies }
