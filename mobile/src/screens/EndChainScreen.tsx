import React, { useState, useEffect } from 'react'
import { StyleSheet, View, Text, TouchableOpacity, ScrollView, Share, Image } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useNavigation, useRoute } from '@react-navigation/native'
import { Colors } from '../constants/colors'
import { WorldMap } from '../components/WorldMap'
import { CountryRow } from '../components/CountryPill'
import { StatBlock } from '../components/StatBlock'
import { getShareCard, ShareCardData } from '../services/api'
import { useAppStore } from '../store/appStore'
import { getShareCardLine } from '../constants/microcopy'

export function EndChainScreen() {
  const navigation = useNavigation<any>()
  const route = useRoute<any>()
  const { chainId } = route.params ?? {}

  const [shareCard, setShareCard] = useState<ShareCardData | null>(null)
  const [loading, setLoading] = useState(true)
  const { watchData, lastSentenceText, setActiveChain } = useAppStore()

  useEffect(() => {
    if (chainId) {
      loadShareCard()
    }
    // Clear active chain on end
    setActiveChain(null)
  }, [chainId])

  const loadShareCard = async () => {
    try {
      const card = await getShareCard(chainId)
      setShareCard(card)
    } catch {
      // Card generation might still be in progress
    } finally {
      setLoading(false)
    }
  }

  const handleShare = async () => {
    const people = watchData?.stats.peopleReached ?? shareCard?.stats.sentPeople ?? 0
    const countries = watchData?.stats.countriesReached.length ?? shareCard?.stats.sentCountries ?? 0
    const variant = shareCard?.variant ?? 1
    const copyLine = getShareCardLine(variant, people, countries)

    try {
      await Share.share({
        message: `${copyLine}\n\nconnected.app`,
        url: shareCard?.imageUrl ?? undefined,
      })
    } catch {
      // Share cancelled
    }
  }

  const people = watchData?.stats.peopleReached ?? 0
  const countries = watchData?.stats.countriesReached ?? []

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Journey complete</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Sentence text — from watchData or persisted lastSentenceText */}
        <View style={styles.sentenceCard}>
          <Text style={styles.sentenceText} numberOfLines={4}>
            "{watchData?.sentenceText ?? lastSentenceText ?? '…'}"
          </Text>
        </View>

        <Text style={styles.sectionLabel}>Your sentence travelled</Text>

        {/* Stats */}
        <View style={styles.statsRow}>
          <StatBlock value={people} label="people" />
          <StatBlock value={countries.length} label="countries" />
        </View>

        {/* Countries */}
        {countries.length > 0 && (
          <View style={styles.countriesSection}>
            <CountryRow codes={countries} />
          </View>
        )}

        {/* Mini map */}
        <View style={styles.mapWrapper}>
          <WorldMap highlightedCountries={countries} compact />
        </View>

        {/* Share card preview */}
        {shareCard?.imageUrl && (
          <View style={styles.cardPreviewWrapper}>
            <Image
              source={{ uri: shareCard.imageUrl }}
              style={styles.cardPreview}
              resizeMode="cover"
            />
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.shareButton} onPress={handleShare}>
          <Text style={styles.shareButtonText}>Share your journey</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.doneButton}
          onPress={() => navigation.navigate('Home')}
        >
          <Text style={styles.doneButtonText}>Done</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerTitle: { fontSize: 15, color: Colors.textSecondary },
  scrollContent: { padding: 20, paddingBottom: 40 },
  sentenceCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 24,
    marginBottom: 24,
  },
  sentenceText: {
    fontSize: 24,
    color: Colors.textPrimary,
    lineHeight: 34,
  },
  sectionLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 16,
  },
  statsRow: {
    flexDirection: 'row',
    marginBottom: 20,
  },
  countriesSection: { marginBottom: 20 },
  mapWrapper: { marginBottom: 24 },
  cardPreviewWrapper: {
    borderRadius: 12,
    overflow: 'hidden',
    aspectRatio: 1,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  cardPreview: { width: '100%', height: '100%' },
  footer: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    paddingTop: 12,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  shareButton: {
    backgroundColor: Colors.textPrimary,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
  },
  shareButtonText: { fontSize: 16, color: Colors.surface },
  doneButton: {
    paddingVertical: 14,
    alignItems: 'center',
  },
  doneButtonText: { fontSize: 15, color: Colors.textSecondary },
})
