/**
 * Update Store - Manages app update notification state
 */
import { create } from 'zustand'

interface UpdateState {
  /** Whether an update is available */
  updateAvailable: boolean
  /** The new service worker waiting to activate */
  waitingWorker: ServiceWorker | null
  /** Show the update modal */
  showUpdateModal: () => void
  /** Hide the update modal */
  hideUpdateModal: () => void
  /** Set the waiting worker */
  setWaitingWorker: (worker: ServiceWorker | null) => void
  /** Apply the update (skip waiting + reload) */
  applyUpdate: () => void
}

export const useUpdateStore = create<UpdateState>((set, get) => ({
  updateAvailable: false,
  waitingWorker: null,

  showUpdateModal: () => set({ updateAvailable: true }),
  hideUpdateModal: () => set({ updateAvailable: false }),

  setWaitingWorker: (worker) => set({ waitingWorker: worker }),

  applyUpdate: () => {
    const { waitingWorker } = get()
    if (waitingWorker) {
      waitingWorker.postMessage({ type: 'SKIP_WAITING' })
      window.location.reload()
    }
  },
}))
