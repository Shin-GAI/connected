import React, { useEffect } from 'react'
import { StyleSheet, Text } from 'react-native'
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withTiming,
  withDelay,
  runOnJS,
} from 'react-native-reanimated'
import { Colors } from '../constants/colors'

interface MicroCopyFlashProps {
  text: string
  onFinished: () => void
}

export function MicroCopyFlash({ text, onFinished }: MicroCopyFlashProps) {
  const opacity = useSharedValue(0)

  useEffect(() => {
    opacity.value = withSequence(
      withTiming(1, { duration: 200 }),
      withDelay(600, withTiming(0, { duration: 300 }))
    )

    // Navigate away after animation
    const timer = setTimeout(() => {
      runOnJS(onFinished)()
    }, 1100)

    return () => clearTimeout(timer)
  }, [])

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }))

  return (
    <Animated.View style={[styles.container, animatedStyle]}>
      <Text style={styles.text}>{text}</Text>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  text: {
    fontSize: 13,
    fontStyle: 'italic',
    color: Colors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: 40,
  },
})
