import { create } from 'zustand'
import { demoActors } from '@/shared/mocks/demoActors'

const useIdentityStore = create((set) => ({
  selectedActorId: demoActors[0].id,
  selectActor: (selectedActorId) => set({ selectedActorId }),
}))

export { useIdentityStore }
