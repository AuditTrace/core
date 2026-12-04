// Demo-only directory aligned with the App Shell mock IDs. Not authentication.
const demoActors = [
  {
    id: 'USR-001',
    name: 'Camila Ribeiro',
    role: 'auditor',
    canRequest: false,
    canEdit: false,
    canApprove: false,
  },
  {
    id: 'USR-002',
    name: 'Mariana Costa',
    role: 'requester',
    canRequest: true,
    canEdit: true,
    canApprove: false,
  },
  {
    id: 'USR-003',
    name: 'Rafael Almeida',
    role: 'approver',
    canRequest: false,
    canEdit: false,
    canApprove: true,
  },
  {
    id: 'USR-004',
    name: 'Joana Martins',
    role: 'requester_approver',
    canRequest: true,
    canEdit: true,
    canApprove: true,
  },
]

export function createDemoActorDirectory() {
  const byId = new Map(demoActors.map((actor) => [actor.id, actor]))
  return {
    async getActor(actorId) {
      const actor = byId.get(actorId)
      return actor ? { ...actor } : null
    },
    async listActors() {
      return demoActors.map((actor) => ({ ...actor }))
    },
  }
}
