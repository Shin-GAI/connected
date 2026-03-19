import React, { useState } from 'react'
import { StyleSheet, View, Text, TouchableOpacity, ActivityIndicator } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useNavigation, useRoute } from '@react-navigation/native'
import { Colors } from '../constants/colors'
import { reportHop } from '../services/api'

type Reason = 'harmful_content' | 'spam' | 'other'

const REASONS: { key: Reason; label: string }[] = [
  { key: 'harmful_content', label: 'Harmful content' },
  { key: 'spam', label: 'Spam or repetitive' },
  { key: 'other', label: 'Something else' },
]

export function ReportModalScreen() {
  const navigation = useNavigation()
  const route = useRoute<any>()
  const { hopId } = route.params ?? {}

  const [selected, setSelected] = useState<Reason | null>(null)
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)

  const handleSubmit = async () => {
    if (!selected || !hopId) return
    setLoading(true)
    try {
      await reportHop(hopId, selected)
      setDone(true)
    } catch {
      // Best effort
      setDone(true)
    } finally {
      setLoading(false)
    }
  }

  if (done) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.content}>
          <Text style={styles.title}>Noted.</Text>
          <Text style={styles.body}>We'll look into it. Thank you.</Text>
          <TouchableOpacity style={styles.primaryButton} onPress={() => navigation.goBack()}>
            <Text style={styles.primaryButtonText}>Go back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.content}>
        <Text style={styles.title}>Report this sentence</Text>
        <Text style={styles.body}>What's the issue?</Text>

        <View style={styles.reasons}>
          {REASONS.map(r => (
            <TouchableOpacity
              key={r.key}
              style={[styles.reasonRow, selected === r.key && styles.reasonRowSelected]}
              onPress={() => setSelected(r.key)}
            >
              <View style={[styles.radio, selected === r.key && styles.radioSelected]} />
              <Text style={styles.reasonLabel}>{r.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          style={[styles.primaryButton, !selected && styles.primaryButtonDisabled]}
          onPress={handleSubmit}
          disabled={!selected || loading}
        >
          {loading ? (
            <ActivityIndicator color={Colors.surface} />
          ) : (
            <Text style={styles.primaryButtonText}>Submit</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity style={styles.cancelButton} onPress={() => navigation.goBack()}>
          <Text style={styles.cancelButtonText}>Cancel</Text>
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
    paddingHorizontal: 32,
  },
  title: {
    fontSize: 22,
    color: Colors.textPrimary,
    fontWeight: '400',
    marginBottom: 8,
  },
  body: {
    fontSize: 15,
    color: Colors.textSecondary,
    marginBottom: 32,
  },
  reasons: {
    gap: 16,
    marginBottom: 40,
  },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  reasonRowSelected: {
    borderColor: Colors.accent,
    backgroundColor: 'rgba(201, 169, 110, 0.06)',
  },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: Colors.border,
  },
  radioSelected: {
    borderColor: Colors.accent,
    backgroundColor: Colors.accent,
  },
  reasonLabel: {
    fontSize: 15,
    color: Colors.textPrimary,
  },
  primaryButton: {
    backgroundColor: Colors.textPrimary,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 12,
  },
  primaryButtonDisabled: { opacity: 0.3 },
  primaryButtonText: { fontSize: 16, color: Colors.surface },
  cancelButton: { paddingVertical: 14, alignItems: 'center' },
  cancelButtonText: { fontSize: 15, color: Colors.textSecondary },
})
