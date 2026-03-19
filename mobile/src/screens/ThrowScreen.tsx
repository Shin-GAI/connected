import React, { useState, useRef } from 'react'
import {
  StyleSheet, View, Text, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, ActivityIndicator, ScrollView,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import { Colors } from '../constants/colors'
import { throwSentence } from '../services/api'
import { useAppStore } from '../store/appStore'

const MAX_CHARS = 100
const CHAR_WARN_THRESHOLD = 80

export function ThrowScreen() {
  const navigation = useNavigation<any>()
  const [text, setText] = useState('')
  const [mode, setMode] = useState<'PULSE' | 'CHAIN'>('PULSE')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [modeTooltipShown] = useState(false)
  const inputRef = useRef<TextInput>(null)
  const setActiveChain = useAppStore(s => s.setActiveChain)

  const charCount = text.length
  const showCounter = charCount >= CHAR_WARN_THRESHOLD
  const isOverLimit = charCount > MAX_CHARS
  const canSend = text.trim().length > 0 && !isOverLimit && !loading

  const handleSend = async () => {
    if (!canSend) return
    setLoading(true)
    setError(null)

    try {
      const result = await throwSentence(text.trim(), mode)
      setActiveChain(result)
      navigation.replace('Watch', { sentenceId: result.sentenceId })
    } catch (err: any) {
      const code = err?.response?.data?.error
      if (code === 'CONTENT_FILTERED') {
        setError("This one can't travel. Try something a little different.")
      } else if (code === 'ACTIVE_CHAIN_EXISTS') {
        setError('Your sentence is still out there.')
        navigation.navigate('Watch')
      } else {
        setError('Something got in the way. Try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  const counterColor = isOverLimit
    ? Colors.error
    : charCount >= 95
    ? Colors.accent
    : Colors.textSecondary

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
            hitSlop={12}
          >
            <Text style={styles.backText}>←</Text>
          </TouchableOpacity>

          <Text style={styles.prompt}>
            What's one sentence{'\n'}you'd send into the world?
          </Text>

          <View style={styles.inputWrapper}>
            <TextInput
              ref={inputRef}
              style={styles.input}
              value={text}
              onChangeText={t => {
                if (t.length <= MAX_CHARS + 5) setText(t) // allow slight overage for UX
                setError(null)
              }}
              placeholder="..."
              placeholderTextColor={Colors.textSecondary}
              multiline
              autoFocus
              maxLength={MAX_CHARS + 5}
              returnKeyType="default"
              blurOnSubmit={false}
            />
          </View>

          {showCounter && (
            <Text style={[styles.counter, { color: counterColor }]}>
              {charCount} / {MAX_CHARS}
            </Text>
          )}

          {error && <Text style={styles.error}>{error}</Text>}

          {/* Mode toggle */}
          <View style={styles.modeRow}>
            <Text style={styles.modeLabel}>Mode</Text>
            <View style={styles.modePills}>
              <TouchableOpacity
                style={[styles.modePill, mode === 'PULSE' && styles.modePillActive]}
                onPress={() => setMode('PULSE')}
              >
                <Text style={[styles.modePillText, mode === 'PULSE' && styles.modePillTextActive]}>
                  Pulse
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modePill, mode === 'CHAIN' && styles.modePillActive]}
                onPress={() => setMode('CHAIN')}
              >
                <Text style={[styles.modePillText, mode === 'CHAIN' && styles.modePillTextActive]}>
                  Chain
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <Text style={styles.modeHint}>
            {mode === 'PULSE'
              ? 'Branches to many at once.'
              : 'Travels one person at a time.'}
          </Text>

          <TouchableOpacity
            style={[styles.sendButton, !canSend && styles.sendButtonDisabled]}
            onPress={handleSend}
            disabled={!canSend}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator color={Colors.surface} />
            ) : (
              <Text style={styles.sendButtonText}>Send it into the world</Text>
            )}
          </TouchableOpacity>

          <Text style={styles.disclaimer}>
            It travels for 24 hours. You cannot edit it after.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 28,
    paddingBottom: 40,
  },
  backButton: {
    marginTop: 12,
    marginBottom: 36,
    alignSelf: 'flex-start',
  },
  backText: {
    fontSize: 24,
    color: Colors.textPrimary,
  },
  prompt: {
    fontSize: 15,
    color: Colors.textSecondary,
    lineHeight: 24,
    marginBottom: 24,
  },
  inputWrapper: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    minHeight: 120,
    padding: 16,
  },
  input: {
    fontSize: 24,
    color: Colors.textPrimary,
    lineHeight: 34,
    textAlignVertical: 'top',
    minHeight: 88,
  },
  counter: {
    fontSize: 12,
    textAlign: 'right',
    marginTop: 6,
    marginRight: 4,
  },
  error: {
    fontSize: 13,
    color: Colors.error,
    marginTop: 10,
    lineHeight: 18,
  },
  modeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 28,
    gap: 12,
  },
  modeLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  modePills: {
    flexDirection: 'row',
    gap: 8,
  },
  modePill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  modePillActive: {
    backgroundColor: Colors.textPrimary,
    borderColor: Colors.textPrimary,
  },
  modePillText: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  modePillTextActive: {
    color: Colors.surface,
  },
  modeHint: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 6,
    fontStyle: 'italic',
  },
  sendButton: {
    backgroundColor: Colors.textPrimary,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 32,
  },
  sendButtonDisabled: {
    opacity: 0.3,
  },
  sendButtonText: {
    fontSize: 16,
    color: Colors.surface,
    letterSpacing: 0.3,
  },
  disclaimer: {
    fontSize: 11,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 14,
    lineHeight: 16,
  },
})
