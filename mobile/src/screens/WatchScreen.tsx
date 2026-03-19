import React, { useEffect, useCallback, useRef, useState } from 'react'
import { StyleSheet, View, Text, ScrollView, TouchableOpacity } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useNavigation, useRoute } from '@react-navigation/native'
import { Colors } from '../constants/colors'
import { WorldMap } from '../components/WorldMap'
import { CountryRow } from '../components/CountryPill'
import { StatBlock } from '../components/StatBlock'
import { watchSentence, WatchData } from '../services/api'
import { useAppStore } from '../store/appStore'

export function WatchScreen() {
  const navigation = useNavigation<any>()
  const route = useRoute<any>()
  const { sentenceId } = route.params ?? {}

  const { activeChain, setWatchData } = useAppStore()
  const [data, setData] = useState<WatchData | null>(null)
  const [loading, setLoading] = useState(true)
  const [timeLeft, setTimeLeft] = useState('')

  const resolvedSentenceId = sentenceId ?? activeChain?.sentenceId
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const refresh = useCallback(async () => {
    if (!resolvedSentenceId) return
    try {
      const result = await watchSentence(resolvedSentenceId)
      setData(result)
      setWatchData(result)
      setLoading(false)

      if (result.status !== 'ACTIVE') {
        navigation.replace('EndChain', { chainId: result.chainId })
      }
    } catch {
      // Offline
    }
  }, [resolvedSentenceId])

  const updateCountdown = useCallback(() => {
    if (!data?.expiresAt) return
    const ms = new Date(data.expiresAt).getTime() - Date.now()
    if (ms <= 0) {
      setTimeLeft('Ending...')
      return
    }
    const h = Math.floor(ms / 3_600_000)
    const m = Math.floor((ms % 3_600_000) / 60_000)
    setTimeLeft(h > 0 ? `${h}h ${m}m` : `${m}m`)
  }, [data?.expiresAt])

  useEffect(() => {
    refresh()
    pollRef.current = setInterval(refresh, 10_000)
    return () => {
      if (pollRef.current) clearInterval(pollRef.current)
    }
  }, [refresh])

  useEffect(() => {
    updateCountdown()
    countdownRef.current = setInterval(updateCountdown, 60_000)
    return () => {
      if (countdownRef.current) clearInterval(countdownRef.current)
    }
  }, [updateCountdown])

  if (loading || !data) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Finding its first readers...</Text>
        </View>
      </SafeAreaView>
    )
  }

  const isLive = data.status === 'ACTIVE'

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={12}>
          <Text style={styles.backText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Your sentence</Text>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {/* Sentence text */}
        <View style={styles.sentenceCard}>
          <Text style={styles.sentenceText}>{data && '"'}{data.stats && data.stats.peopleReached >= 0 ? data.stats.peopleReached : ''}</Text>
          <Text style={styles.sentenceText}>
            "{activeChain?.sentenceId ? '…' : data.pathCountries[0] ?? '…'}"
          </Text>
        </View>

        {/* Mode chip */}
        <View style={[styles.modeChip, data.mode === 'PULSE' ? styles.pulseBg : styles.chainBg]}>
          <Text style={styles.modeChipText}>{data.mode}</Text>
        </View>

        {/* Mini map */}
        <View style={styles.mapWrapper}>
          <WorldMap
            highlightedCountries={data.stats.countriesReached}
            compact
          />
        </View>

        {/* Countries */}
        {data.stats.countriesReached.length > 0 && (
          <View style={styles.section}>
            <CountryRow codes={data.stats.countriesReached} />
          </View>
        )}

        {/* Stats */}
        <View style={styles.statsRow}>
          <StatBlock value={data.stats.peopleReached} label="people reached" />
          <StatBlock value={data.stats.countriesReached.length} label="countries" />
          {isLive && <StatBlock value={data.stats.liveHopCount} label="travelling" />}
        </View>

        {/* Countdown */}
        {isLive && (
          <Text style={styles.countdown}>Ends in  {timeLeft}</Text>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.footerButton} onPress={() => navigation.navigate('EndChain', { chainId: activeChain?.chainId })}>
          <Text style={styles.footerButtonTextSecondary}>Share early</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.footerButtonPrimary} onPress={() => navigation.goBack()}>
          <Text style={styles.footerButtonText}>Done</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { fontSize: 15, color: Colors.textSecondary, fontStyle: 'italic' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 16,
  },
  backText: { fontSize: 24, color: Colors.textPrimary },
  headerTitle: { fontSize: 15, color: Colors.textSecondary },
  scroll: { flex: 1 },
  scrollContent: { padding: 20, paddingBottom: 40 },
  sentenceCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 24,
    marginBottom: 12,
  },
  sentenceText: {
    fontSize: 24,
    color: Colors.textPrimary,
    lineHeight: 34,
    fontWeight: '400',
  },
  modeChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
    marginBottom: 20,
  },
  pulseBg: { backgroundColor: 'rgba(232, 132, 90, 0.15)' },
  chainBg: { backgroundColor: 'rgba(91, 158, 154, 0.15)' },
  modeChipText: { fontSize: 11, color: Colors.textSecondary, letterSpacing: 1, textTransform: 'uppercase' },
  mapWrapper: { marginBottom: 16 },
  section: { marginBottom: 20 },
  statsRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: 20,
    marginBottom: 16,
  },
  countdown: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  footer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingBottom: 20,
    paddingTop: 12,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  footerButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  footerButtonPrimary: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: Colors.textPrimary,
    alignItems: 'center',
  },
  footerButtonText: { fontSize: 15, color: Colors.surface },
  footerButtonTextSecondary: { fontSize: 15, color: Colors.textSecondary },
})
