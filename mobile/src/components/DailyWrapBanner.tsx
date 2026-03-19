import React, { useEffect, useRef } from 'react'
import { StyleSheet, View, Text, TouchableOpacity } from 'react-native'
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withDelay } from 'react-native-reanimated'
import { Colors } from '../constants/colors'
import { DailyWrapData } from '../services/api'
import { getDailyWrapLine } from '../constants/microcopy'
import { useAppStore } from '../store/appStore'

interface DailyWrapBannerProps {
  data: DailyWrapData
}

export function DailyWrapBanner({ data }: DailyWrapBannerProps) {
  const dismissDailyWrap = useAppStore(s => s.dismissDailyWrap)
  const translateY = useSharedValue(-200)
  const autoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    translateY.value = withTiming(0, { duration: 400 })

    autoTimerRef.current = setTimeout(() => {
      dismiss()
    }, 6000)

    return () => {
      if (autoTimerRef.current) clearTimeout(autoTimerRef.current)
    }
  }, [])

  const dismiss = () => {
    translateY.value = withTiming(-200, { duration: 300 })
    setTimeout(() => dismissDailyWrap(), 300)
  }

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }))

  const line = getDailyWrapLine(
    data.variant,
    data.totalSentPeople + data.totalCarriedPeople,
    data.totalSentCountries.length + data.totalCarriedCountries.length
  )

  return (
    <Animated.View style={[styles.banner, animatedStyle]}>
      <View style={styles.content}>
        <Text style={styles.line}>{line}</Text>
        <View style={styles.statsRow}>
          <Text style={styles.stat}>
            Sent {data.totalSentPeople} · {data.totalSentCountries.length} countries
          </Text>
          <Text style={styles.separator}> · </Text>
          <Text style={styles.stat}>
            Carried {data.totalCarriedPeople} · {data.totalCarriedCountries.length} countries
          </Text>
        </View>
      </View>
      <TouchableOpacity onPress={dismiss} style={styles.closeButton} hitSlop={8}>
        <Text style={styles.closeText}>×</Text>
      </TouchableOpacity>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingTop: 52,
    paddingBottom: 16,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'flex-start',
    zIndex: 100,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 4,
  },
  content: {
    flex: 1,
  },
  line: {
    fontSize: 15,
    color: Colors.textPrimary,
    marginBottom: 6,
    lineHeight: 22,
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  stat: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  separator: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  closeButton: {
    marginLeft: 12,
    marginTop: 2,
  },
  closeText: {
    fontSize: 20,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
})
