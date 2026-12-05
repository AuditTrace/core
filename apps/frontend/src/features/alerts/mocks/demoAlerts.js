/**
 * Dados demonstrativos isolados para visualização local da Central de Alertas
 * quando selecionado explicitamente o modo demonstração (nunca usados como
 * fallback silencioso para falhas da API).
 */
export const DEMO_ALERTS = [
  {
    id: 'ALT-001',
    policyCode: 'R02',
    subjectId: 'PO-1042',
    subjectType: 'purchase',
    subjectName: 'Compra de Licenças Cloud',
    title: 'Tentativa de autoaprovação bloqueada',
    description:
      'O solicitante USR-018 tentou aprovar o próprio pedido PO-1042. A operação foi bloqueada e registrada para revisão.',
    severity: 'critical',
    evidenceIds: ['EVT-410', 'EVT-411'],
    evidenceAvailable: true,
    status: 'Open',
    decision: null,
    decisionJustification: null,
    reviewedBy: null,
    reviewedAt: null,
    createdAt: '2026-12-03T09:15:00.000Z',
  },
  {
    id: 'ALT-002',
    policyCode: 'R01',
    subjectId: 'PO-1039',
    subjectType: 'purchase',
    subjectName: 'Serviços de Consultoria TI',
    title: 'Valor alterado após aprovação vigente',
    description:
      'O valor do pedido PO-1039 foi alterado após aprovação prévia, invalidando a aprovação anterior.',
    severity: 'high',
    evidenceIds: ['EVT-405'],
    evidenceAvailable: true,
    status: 'Open',
    decision: null,
    decisionJustification: null,
    reviewedBy: null,
    reviewedAt: null,
    createdAt: '2026-12-03T10:20:00.000Z',
  },
  {
    id: 'ALT-003',
    policyCode: 'R03',
    subjectId: 'SUP-001',
    subjectType: 'supplier',
    subjectName: 'DataCore Infraestrutura SA',
    title: 'Fornecedor crítico sem avaliação de segurança vigente',
    description:
      'Fornecedor classificado como crítico não possui avaliação de segurança válida dentro da janela esperada.',
    severity: 'high',
    evidenceIds: [],
    evidenceAvailable: false,
    status: 'Open',
    decision: null,
    decisionJustification: null,
    reviewedBy: null,
    reviewedAt: null,
    createdAt: '2026-12-03T11:05:00.000Z',
  },
  {
    id: 'ALT-004',
    policyCode: 'R04',
    subjectId: 'SUP-002',
    subjectType: 'supplier',
    subjectName: 'CloudSec Parceiros Ltda',
    title: 'Risco indireto identificado na cadeia de fornecimento',
    description:
      'Análise de dependências (DFS) identificou caminho indireto até fornecedor com risco crítico.',
    severity: 'medium',
    evidenceIds: ['EVT-398'],
    evidenceAvailable: true,
    status: 'Reviewed',
    decision: 'acknowledged',
    decisionJustification:
      'Risco documentado e plano de mitigação solicitado ao gestor da conta.',
    reviewedBy: 'USR-019',
    reviewedAt: '2026-12-03T14:30:00.000Z',
    createdAt: '2026-12-02T16:40:00.000Z',
  },
]
