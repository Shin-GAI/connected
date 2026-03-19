import { create } from 'zustand'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { UserState, ThrowResult, PendingHop, WatchData, DailyWrapData } from '../services/api'

interface AppStore {
  // User state
  user: UserState | null
  isLoading: boolean
  error: string | null

  // Active chain (sender view)
  activeChain: ThrowResult | null
  watchData: WatchData | null
  // Sentence text survives setActiveChain(null) so EndChainScreen can still display it
  lastSentenceText: string | null

  // Receive state
  pendingHop: PendingHop | null

  // Daily wrap
  dailyWrap: DailyWrapData | null
  dailyWrapDismissed: boolean

  // Map events (recent)
  recentMapHops: Array<{ fromCountry: string | null; toCountry: string | null; ts: number }>
  mapSince: number

  // Actions
  setUser: (user: UserState | null) => void
  setLoading: (loading: boolean) => void
  setError: (error: string | null) => void
  setActiveChain: (chain: ThrowResult | null) => void
  setWatchData: (data: WatchData | null) => void
  setPendingHop: (hop: PendingHop | null) => void
  setDailyWrap: (wrap: DailyWrapData | null) => void
  dismissDailyWrap: () => void
  addMapHop: (hop: { fromCountry: string | null; toCountry: string | null; ts: number }) => void
  setMapSince: (ts: number) => void
  reset: () => void
}

const ACTIVE_CHAIN_KEY = '@connected/active_chain'

export const useAppStore = create<AppStore>((set, get) => ({
  user: null,
  isLoading: false,
  error: null,
  activeChain: null,
  watchData: null,
  lastSentenceText: null,
  pendingHop: null,
  dailyWrap: null,
  dailyWrapDismissed: false,
  recentMapHops: [],
  mapSince: Date.now() - 60_000,

  setUser: (user) => set({ user }),
  setLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),

  setActiveChain: (chain) => {
    // Persist sentence text before possibly clearing the chain
    const update: Partial<AppStore> = { activeChain: chain }
    if (chain?.sentenceText) update.lastSentenceText = chain.sentenceText
    set(update)
    if (chain) {
      AsyncStorage.setItem(ACTIVE_CHAIN_KEY, JSON.stringify(chain)).catch(() => null)
    } else {
      AsyncStorage.removeItem(ACTIVE_CHAIN_KEY).catch(() => null)
    }
  },

  setWatchData: (watchData) => {
    const update: Partial<AppStore> = { watchData }
    if (watchData?.sentenceText) update.lastSentenceText = watchData.sentenceText
    set(update)
  },
  setPendingHop: (pendingHop) => set({ pendingHop }),

  setDailyWrap: (dailyWrap) => set({ dailyWrap, dailyWrapDismissed: false }),
  dismissDailyWrap: () => set({ dailyWrap: null, dailyWrapDismissed: true }),

  addMapHop: (hop) =>
    set(state => ({
      recentMapHops: [...state.recentMapHops.slice(-99), hop],
    })),

  setMapSince: (mapSince) => set({ mapSince }),

  reset: () =>
    set({
      user: null,
      isLoading: false,
      error: null,
      activeChain: null,
      watchData: null,
      lastSentenceText: null,
      pendingHop: null,
      dailyWrap: null,
      dailyWrapDismissed: false,
      recentMapHops: [],
      mapSince: Date.now() - 60_000,
    }),
}))

// Rehydrate active chain from AsyncStorage on startup
export async function rehydrateStore(): Promise<void> {
  const raw = await AsyncStorage.getItem(ACTIVE_CHAIN_KEY)
  if (raw) {
    try {
      const chain = JSON.parse(raw) as ThrowResult
      useAppStore.getState().setActiveChain(chain)
    } catch {
      // Ignore corrupt data
    }
  }
}
