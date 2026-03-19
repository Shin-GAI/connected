import React, { useCallback } from 'react'
import { StyleSheet, View, Text, Dimensions } from 'react-native'
import { PanGestureHandler, PanGestureHandlerGestureEvent } from 'react-native-gesture-handler'
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedGestureHandler,
  withSpring,
  withTiming,
  runOnJS,
  interpolate,
  Extrapolate,
} from 'react-native-reanimated'
import { Colors } from '../constants/colors'

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window')
const PASS_THRESHOLD = SCREEN_WIDTH * 0.4
const REST_THRESHOLD = SCREEN_HEIGHT * 0.3

interface SwipeableCardProps {
  children: React.ReactNode
  onPass: () => void
  onRestInitiate: () => void
}

export function SwipeableCard({ children, onPass, onRestInitiate }: SwipeableCardProps) {
  const translateX = useSharedValue(0)
  const translateY = useSharedValue(0)

  const gestureHandler = useAnimatedGestureHandler<PanGestureHandlerGestureEvent>({
    onStart: () => {},
    onActive: (event) => {
      // Only allow right or down (not left/up as meaningful actions)
      translateX.value = Math.max(0, event.translationX)
      translateY.value = Math.max(0, event.translationY)
    },
    onEnd: (event) => {
      // Swipe right: pass
      if (event.translationX > PASS_THRESHOLD) {
        translateX.value = withTiming(SCREEN_WIDTH * 1.5, { duration: 300 })
        translateY.value = withTiming(0, { duration: 300 })
        runOnJS(onPass)()
        return
      }

      // Swipe down: initiate rest
      if (event.translationY > REST_THRESHOLD) {
        translateX.value = withSpring(0)
        translateY.value = withSpring(0)
        runOnJS(onRestInitiate)()
        return
      }

      // Snap back
      translateX.value = withSpring(0)
      translateY.value = withSpring(0)
    },
  })

  const animatedStyle = useAnimatedStyle(() => {
    const rightRatio = interpolate(translateX.value, [0, PASS_THRESHOLD], [0, 1], Extrapolate.CLAMP)
    const downRatio = interpolate(translateY.value, [0, REST_THRESHOLD], [0, 1], Extrapolate.CLAMP)

    return {
      transform: [
        { translateX: translateX.value },
        { translateY: translateY.value },
        { rotate: `${rightRatio * 5}deg` },
      ],
    }
  })

  const passOverlayStyle = useAnimatedStyle(() => {
    const opacity = interpolate(translateX.value, [0, PASS_THRESHOLD * 0.5], [0, 0.3], Extrapolate.CLAMP)
    return { opacity }
  })

  const restOverlayStyle = useAnimatedStyle(() => {
    const opacity = interpolate(translateY.value, [0, REST_THRESHOLD * 0.5], [0, 0.3], Extrapolate.CLAMP)
    return { opacity }
  })

  return (
    <PanGestureHandler onGestureEvent={gestureHandler}>
      <Animated.View style={[styles.card, animatedStyle]}>
        {/* Pass (right) tint overlay */}
        <Animated.View style={[StyleSheet.absoluteFill, styles.passOverlay, passOverlayStyle]} />
        {/* Rest (down) tint overlay */}
        <Animated.View style={[StyleSheet.absoluteFill, styles.restOverlay, restOverlayStyle]} />

        {children}
      </Animated.View>
    </PanGestureHandler>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 32,
    marginHorizontal: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
    overflow: 'hidden',
  },
  passOverlay: {
    backgroundColor: Colors.passGreen,
    borderRadius: 20,
    pointerEvents: 'none',
  },
  restOverlay: {
    backgroundColor: Colors.restBlue,
    borderRadius: 20,
    pointerEvents: 'none',
  },
})
