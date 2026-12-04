import { create } from 'zustand'
import { demoActors } from '@/shared/mocks/demoActors'

const ACTOR_STORAGE_KEY = 'audittrace-demo-actor'

function getInitialActorId() {
  try {
    const storedActorId = window.localStorage.getItem(ACTOR_STORAGE_KEY)
    if (demoActors.some(({ id }) => id === storedActorId)) return storedActorId
  } catch {
    // The in-memory identity also works when browser storage is unavailable.
  }

  return demoActors[0].id
}

const useIdentityStore = create((set) => ({
  selectedActorId: getInitialActorId(),
  selectActor: (selectedActorId) => {
    if (!demoActors.some(({ id }) => id === selectedActorId)) return

    set({ selectedActorId })
    try {
      window.localStorage.setItem(ACTOR_STORAGE_KEY, selectedActorId)
    } catch {
      // Keep the selection in memory when browser storage is unavailable.
    }
  },
}))

export { useIdentityStore }
