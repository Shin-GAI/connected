import React from 'react'
import { StyleSheet, View, Text } from 'react-native'
import { Colors } from '../constants/colors'

interface CountryPillProps {
  code: string
}

export function CountryPill({ code }: CountryPillProps) {
  return (
    <View style={styles.pill}>
      <Text style={styles.text}>{code}</Text>
    </View>
  )
}

interface CountryRowProps {
  codes: string[]
  maxVisible?: number
}

export function CountryRow({ codes, maxVisible = 8 }: CountryRowProps) {
  const visible = codes.slice(0, maxVisible)
  const overflow = codes.length - maxVisible

  return (
    <View style={styles.row}>
      {visible.map(code => (
        <CountryPill key={code} code={code} />
      ))}
      {overflow > 0 && (
        <View style={styles.pill}>
          <Text style={styles.text}>+{overflow}</Text>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  pill: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  text: {
    fontSize: 11,
    color: Colors.textSecondary,
    letterSpacing: 0.5,
    fontWeight: '500',
  },
})
