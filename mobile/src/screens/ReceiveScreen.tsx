import React, { useState, useEffect, useCallback, useRef } from 'react'
import { StyleSheet, View, Text, TouchableOpacity } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { useNavigation } from '@react-navigation/native'
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withRepeat, withSequence } from 'react-native-reanimated'
import { Colors } from '../constants/colors'
import { SwipeableCard } from '../components/SwipeableCard'
import { MicroCopyFlash } from '../components/MicroCopyFlash'
import { CountryRow } from '../components/CountryPill'
import { getPendingHop, passHop, PendingHop } from '../services/api'
import { useAppStore } from '../store/appStore'
import { getRandomPassLine } from '../constants/microcopy'

type ScreenState = 'loading' | 'receive' | 'passed' | 'expired' | 'empty'

export function ReceiveScreen() {
  const navigation = useNavigation<any>()
  const [screenState, setScreenState] = useState<ScreenState>('loading')
  const [hop, setHop] = useState<PendingHop | null>(null)
  const [passLine, setPassLine] = useState('')
  const [timeLeft, setTimeLeft] = useState('')
  const setPendingHop = useAppStore(s => s.setPendingHop)
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Hint opacity (fade out after 3s)
  const hintOpacity = useSharedValue(1)
  const pulseDot = useSharedValue(1)

  useEffect(() => {
    loadHop()
  }, [])

  const loadHop = async () => {
    try {
      const pending = await getPendingHop()
      if (!pending) {
        setScreenState('empty')
        return
      }

      setHop(pending)
      setPendingHop(pending)
      setScreenState('receive')

      // Fade hint after 3s
      setTimeout(() => {
        hintOpacity.value = withTiming(0, { duration: 600 })
      }, 3000)

      // Pulse dot animation
      pulseDot.value = withRepeat(
        withSequence(withTiming(0.6, { duration: 1000 }), withTiming(1, { duration: 1000 })),
        -1,
        true
      )

      updateCountdown(pending)
      countdownRef.current = setInterval(() => updateCountdown(pending), 1000)
    } catch {
      setScreenState('empty')
    }
  }

  const updateCountdown = (h: PendingHop) => {
    const ms = new Date(h.expiresAt).getTime() - Date.now()
    if (ms <= 0) {
      setScreenState('expired')
      return
    }
    const m = Math.floor(ms / 60_000)
    const s = Math.floor((ms % 60_000) / 1000)
    setTimeLeft(m > 0 ? `${m}m` : `${s}s`)
  }

  const handlePass = useCallback(async () => {
    if (!hop) return
    try {
      await passHop(hop.hopId)
      setPendingHop(null)
      setPassLine(getRandomPassLine())
      setScreenState('passed')
    } catch (err: any) {
      if (err?.response?.status === 410) {
        setScreenState('expired')
      }
    }
  }, [hop])

  const handleRestInitiate = useCallback(() => {
    if (!hop) return
    if (countdownRef.current) clearInterval(countdownRef.current)
    navigation.navigate('RestConfirm', { hopId: hop.hopId })
  }, [hop])

  const hintAnimStyle = useAnimatedStyle(() => ({ opacity: hintOpacity.value }))
  const dotAnimStyle = useAnimatedStyle(() => ({ opacity: pulseDot.value }))

  if (screenState === 'loading') {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.centered}>
          <Text style={styles.secondaryText}>Looking...</Text>
        </View>
      </SafeAreaView>
    )
  }

  if (screenState === 'empty') {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.centered}>
          <Text style={styles.bodyText}>Nothing waiting right now.</Text>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backLink}>
            <Text style={styles.secondaryText}>Go back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    )
  }

  if (screenState === 'expired') {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.centered}>
          <Text style={styles.bodyText}>The window just closed.</Text>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backLink}>
            <Text style={styles.secondaryText}>Go home</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    )
  }

  if (screenState === 'passed') {
    return <MicroCopyFlash text={passLine} onFinished={() => navigation.navigate('Home')} />
  }

  return (
    <GestureHandlerRootView style={styles.container}>
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.topHint}>
          <Animated.View style={[dotAnimStyle]}>
            <Text style={styles.restHintIcon}>╲</Text>
          </Animated.View>
        </View>

        <View style={styles.cardArea}>
          <SwipeableCard onPass={handlePass} onRestInitiate={handleRestInitiate}>
            <Text style={styles.sentenceText}>
              "{hop?.sentenceText}"
            </Text>
          </SwipeableCard>
        </View>

        {hop && hop.pathCountries.length > 0 && (
          <View style={styles.pathRow}>
            <Text style={styles.pathLabel}>Travelling from</Text>
            <CountryRow codes={hop.pathCountries.slice(0, 2)} maxVisible={2} />
          </View>
        )}

        <Animated.View style={[styles.hintsContainer, hintAnimStyle]}>
          <Text style={styles.hintText}>← pass it on</Text>
          <Text style={styles.hintText}>↓ let it rest</Text>
        </Animated.View>

        <View style={styles.countdownRow}>
          <Text style={styles.countdownText}>{timeLeft} remaining</Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('ReportModal', { hopId: hop?.hopId })}
            hitSlop={12}
          >
            <Text style={styles.reportLink}>report</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </GestureHandlerRootView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16 },
  cardArea: { flex: 1, justifyContent: 'center' },
  topHint: {
    alignItems: 'center',
    paddingTop: 12,
    opacity: 0.4,
  },
  restHintIcon: { fontSize: 18, color: Colors.textSecondary },
  sentenceText: {
    fontSize: 24,
    color: Colors.textPrimary,
    lineHeight: 36,
    fontWeight: '400',
  },
  pathRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 28,
    paddingBottom: 8,
  },
  pathLabel: { fontSize: 12, color: Colors.textSecondary },
  hintsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 40,
    paddingVertical: 12,
  },
  hintText: { fontSize: 12, color: Colors.textSecondary, fontStyle: 'italic' },
  countdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 28,
    paddingBottom: 24,
    alignItems: 'center',
  },
  countdownText: { fontSize: 13, color: Colors.textSecondary },
  reportLink: { fontSize: 12, color: Colors.textSecondary, textDecorationLine: 'underline' },
  bodyText: { fontSize: 16, color: Colors.textPrimary, textAlign: 'center' },
  secondaryText: { fontSize: 13, color: Colors.textSecondary, fontStyle: 'italic' },
  backLink: { marginTop: 16 },
})
