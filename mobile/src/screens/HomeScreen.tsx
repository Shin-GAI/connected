import React, { useEffect, useCallback, useRef } from 'react'
import { StyleSheet, View, Text, TouchableOpacity, Pressable } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import { Colors } from '../constants/colors'
import { WorldMap } from '../components/WorldMap'
import { StatBlock } from '../components/StatBlock'
import { DailyWrapBanner } from '../components/DailyWrapBanner'
import { useAppStore } from '../store/appStore'
import { getMe, getDailyWrap, getRecentMapHops } from '../services/api'

const POLL_INTERVAL_MS = 10_000

export function HomeScreen() {
  const navigation = useNavigation<any>()
  const {
    user, setUser,
    activeChain, watchData,
    dailyWrap, setDailyWrap,
    recentMapHops, addMapHop, mapSince, setMapSince,
  } = useAppStore()

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Use refs so the interval always calls the latest version of each function
  // without needing to restart the interval when dependencies change.
  const refreshRef = useRef(async () => {})
  const pollMapRef = useRef(async () => {})

  refreshRef.current = async () => {
    try {
      const me = await getMe()
      setUser(me)
      if (me.dailyWrapReady && !dailyWrap) {
        const wrap = await getDailyWrap()
        if (wrap) setDailyWrap(wrap)
      }
    } catch {
      // Offline — silent
    }
  }

  pollMapRef.current = async () => {
    try {
      const result = await getRecentMapHops(mapSince)
      for (const hop of result.hops) {
        addMapHop(hop)
      }
      setMapSince(result.since)
    } catch {
      // Offline — silent
    }
  }

  useEffect(() => {
    refreshRef.current()
    pollMapRef.current()

    pollRef.current = setInterval(() => {
      refreshRef.current()
      pollMapRef.current()
    }, POLL_INTERVAL_MS)

    return () => {
      if (pollRef.current) clearInterval(pollRef.current)
    }
  }, []) // empty deps: interval starts once, refs stay current

  const handleFAB = useCallback(() => {
    if (user?.hasActiveChain) {
      navigation.navigate('Watch')
    } else {
      navigation.navigate('Throw')
    }
  }, [user])

  const handleStatsTap = useCallback(() => {
    if (activeChain) {
      navigation.navigate('Watch', { sentenceId: activeChain.sentenceId })
    }
  }, [activeChain])

  // Derive map countries from recent hops
  const activeMapCountries = [...new Set(
    recentMapHops.flatMap(h => [h.fromCountry, h.toCountry].filter(Boolean) as string[])
  )]

  const sentCountries = watchData?.stats.countriesReached ?? []

  const sentPeople = watchData?.stats.peopleReached ?? 0
  const carriedPeople = 0 // fetched separately via daily stats in a real impl

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {dailyWrap && <DailyWrapBanner data={dailyWrap} />}

      <View style={styles.mapContainer}>
        <WorldMap
          highlightedCountries={sentCountries}
          activeCountries={activeMapCountries}
        />
      </View>

      <Pressable onPress={handleStatsTap} style={styles.statsRow}>
        <StatBlock
          value={sentPeople > 0 ? sentPeople : '—'}
          label="sent"
          secondary={sentCountries.length > 0 ? `${sentCountries.length} countries` : undefined}
        />
        <View style={styles.statDivider} />
        <StatBlock
          value={carriedPeople > 0 ? carriedPeople : '—'}
          label="carried"
        />
      </Pressable>

      {user?.hasPendingHop && (
        <TouchableOpacity
          style={styles.receiveHint}
          onPress={() => navigation.navigate('Receive')}
          activeOpacity={0.7}
        >
          <Text style={styles.receiveHintText}>A sentence is waiting for you</Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity
        style={[styles.fab, user?.hasActiveChain && styles.fabDisabled]}
        onPress={handleFAB}
        activeOpacity={0.8}
      >
        <Text style={styles.fabText}>{user?.hasActiveChain ? '✦' : '+'}</Text>
      </TouchableOpacity>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  mapContainer: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    paddingVertical: 20,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  statDivider: {
    width: 1,
    backgroundColor: Colors.border,
    marginHorizontal: 20,
  },
  receiveHint: {
    marginHorizontal: 24,
    marginBottom: 8,
    paddingVertical: 12,
    paddingHorizontal: 20,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.accent,
    alignItems: 'center',
  },
  receiveHintText: {
    fontSize: 13,
    color: Colors.accent,
    letterSpacing: 0.3,
  },
  fab: {
    position: 'absolute',
    bottom: 32,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.textPrimary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  fabDisabled: {
    backgroundColor: Colors.textSecondary,
  },
  fabText: {
    fontSize: 24,
    color: Colors.surface,
    lineHeight: 28,
    marginTop: -2,
  },
})
