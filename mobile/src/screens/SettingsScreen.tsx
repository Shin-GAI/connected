import React, { useState } from 'react'
import { StyleSheet, View, Text, Switch, TouchableOpacity, Linking } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import * as Notifications from 'expo-notifications'
import { Colors } from '../constants/colors'
import { updateSettings } from '../services/api'
import { useAppStore } from '../store/appStore'

export function SettingsScreen() {
  const navigation = useNavigation()
  const { user, setUser } = useAppStore()
  const [pushEnabled, setPushEnabled] = useState(user?.pushOptIn ?? false)

  const handlePushToggle = async (value: boolean) => {
    if (value) {
      // Request push permission
      const { status } = await Notifications.requestPermissionsAsync()
      if (status !== 'granted') {
        return
      }

      const tokenData = await Notifications.getExpoPushTokenAsync()
      await updateSettings({ pushOptIn: true, pushToken: tokenData.data })
      setPushEnabled(true)
      if (user) setUser({ ...user, pushOptIn: true })
    } else {
      await updateSettings({ pushOptIn: false })
      setPushEnabled(false)
      if (user) setUser({ ...user, pushOptIn: false })
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={12}>
          <Text style={styles.backText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Settings</Text>
      </View>

      <View style={styles.section}>
        <View style={styles.settingRow}>
          <View style={styles.settingInfo}>
            <Text style={styles.settingLabel}>Notifications</Text>
            <Text style={styles.settingDescription}>
              Get a nudge when a sentence is waiting for you.
            </Text>
          </View>
          <Switch
            value={pushEnabled}
            onValueChange={handlePushToggle}
            trackColor={{ false: Colors.border, true: Colors.accent }}
            thumbColor={Colors.surface}
          />
        </View>
      </View>

      <View style={styles.divider} />

      <View style={styles.linksSection}>
        <TouchableOpacity
          onPress={() => Linking.openURL('https://connected.app/about')}
          style={styles.link}
        >
          <Text style={styles.linkText}>About</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => Linking.openURL('https://connected.app/privacy')}
          style={styles.link}
        >
          <Text style={styles.linkText}>Privacy</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => Linking.openURL('https://connected.app/feedback')}
          style={styles.link}
        >
          <Text style={styles.linkText}>Feedback</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 16,
  },
  backText: { fontSize: 24, color: Colors.textPrimary },
  headerTitle: { fontSize: 17, color: Colors.textPrimary, fontWeight: '500' },
  section: {
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  settingInfo: { flex: 1, paddingRight: 16 },
  settingLabel: {
    fontSize: 15,
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  settingDescription: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginHorizontal: 24,
  },
  linksSection: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    paddingTop: 20,
    gap: 24,
  },
  link: {},
  linkText: {
    fontSize: 13,
    color: Colors.textSecondary,
    textDecorationLine: 'underline',
  },
})
