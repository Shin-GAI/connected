import React from 'react'
import { StyleSheet, View, Text } from 'react-native'
import { Colors } from '../constants/colors'

interface StatBlockProps {
  value: number | string
  label: string
  secondary?: string
}

export function StatBlock({ value, label, secondary }: StatBlockProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.value}>{value}</Text>
      <Text style={styles.label}>{label}</Text>
      {secondary ? <Text style={styles.secondary}>{secondary}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    flex: 1,
  },
  value: {
    fontSize: 28,
    fontWeight: '300',
    color: Colors.textPrimary,
    lineHeight: 34,
  },
  label: {
    fontSize: 11,
    color: Colors.textSecondary,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginTop: 2,
  },
  secondary: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 1,
  },
})
