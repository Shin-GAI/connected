import React, { useState, useEffect, useRef } from 'react'
import { StyleSheet, View, Text, TouchableOpacity, ActivityIndicator } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useNavigation, useRoute } from '@react-navigation/native'
import { Colors } from '../constants/colors'
import { initiateRest, confirmRest } from '../services/api'
import { useAppStore } from '../store/appStore'

type Step = 'step1' | 'step2' | 'done' | 'error'

export function RestConfirmScreen() {
  const navigation = useNavigation<any>()
  const route = useRoute<any>()
  const { hopId } = route.params

  const [step, setStep] = useState<Step>('step1')
  const [token, setToken] = useState<string | null>(null)
  const [restStats, setRestStats] = useState<{ peopleReached: number; countriesReached: number } | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const setPendingHop = useAppStore(s => s.setPendingHop)
  const tokenTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const handleStep1Confirm = async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await initiateRest(hopId)
      setToken(result.token)
      setStep('step2')

      // Token expires in 30s — if user doesn't confirm in time, reset
      tokenTimerRef.current = setTimeout(() => {
        setToken(null)
        setStep('step1')
        setError('Take your time. Tap to try again.')
      }, result.expiresIn * 1000)
    } catch {
      setError('Something got in the way. Try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleStep2Confirm = async () => {
    if (!token) return
    setLoading(true)
    setError(null)

    if (tokenTimerRef.current) clearTimeout(tokenTimerRef.current)

    try {
      const result = await confirmRest(hopId, token)
      setRestStats(result.stats)
      setPendingHop(null)
      setStep('done')
    } catch (err: any) {
      const code = err?.response?.data?.error
      if (code === 'INVALID_TOKEN') {
        setToken(null)
        setStep('step1')
        setError('Take your time. Tap to try again.')
      } else {
        setError('Something got in the way. Try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleCancel = () => {
    if (tokenTimerRef.current) clearTimeout(tokenTimerRef.current)
    navigation.goBack()
  }

  useEffect(() => {
    return () => {
      if (tokenTimerRef.current) clearTimeout(tokenTimerRef.current)
    }
  }, [])

  if (step === 'done') {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.doneContainer}>
          <Text style={styles.doneIcon}>✦</Text>
          <Text style={styles.doneTitle}>The sentence rests here.</Text>
          <Text style={styles.doneBody}>Thank you for carrying it.</Text>
          {restStats && (
            <Text style={styles.doneStats}>
              It reached {restStats.peopleReached} people across {restStats.countriesReached} countries before coming to you.
            </Text>
          )}
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => navigation.navigate('Home')}
          >
            <Text style={styles.primaryButtonText}>Go home</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.content}>
        <Text style={styles.title}>
          {step === 'step1' ? 'Let it rest here?' : 'Are you sure?'}
        </Text>

        <Text style={styles.body}>
          {step === 'step1'
            ? 'The sentence stops with you.\nIt won\'t travel further.'
            : 'Once you confirm, it rests.'}
        </Text>

        {error && <Text style={styles.error}>{error}</Text>}

        <TouchableOpacity
          style={styles.primaryButton}
          onPress={step === 'step1' ? handleStep1Confirm : handleStep2Confirm}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={Colors.surface} />
          ) : (
            <Text style={styles.primaryButtonText}>
              {step === 'step1' ? 'Yes, let it rest' : 'Confirm rest'}
            </Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity style={styles.cancelButton} onPress={handleCancel}>
          <Text style={styles.cancelButtonText}>
            {step === 'step1' ? 'Keep it going' : 'Wait, keep going'}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  title: {
    fontSize: 22,
    color: Colors.textPrimary,
    fontWeight: '400',
    textAlign: 'center',
    marginBottom: 16,
  },
  body: {
    fontSize: 15,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 40,
  },
  error: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontStyle: 'italic',
    textAlign: 'center',
    marginBottom: 20,
  },
  primaryButton: {
    width: '100%',
    paddingVertical: 16,
    backgroundColor: Colors.textPrimary,
    borderRadius: 14,
    alignItems: 'center',
    marginBottom: 12,
  },
  primaryButtonText: { fontSize: 16, color: Colors.surface },
  cancelButton: {
    width: '100%',
    paddingVertical: 16,
    alignItems: 'center',
  },
  cancelButtonText: { fontSize: 16, color: Colors.textSecondary },
  doneContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  doneIcon: { fontSize: 32, color: Colors.accent, marginBottom: 24 },
  doneTitle: {
    fontSize: 22,
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: 8,
  },
  doneBody: {
    fontSize: 15,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: 24,
  },
  doneStats: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 40,
    fontStyle: 'italic',
  },
})
