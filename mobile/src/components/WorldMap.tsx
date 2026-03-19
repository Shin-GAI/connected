import React, { useRef, useCallback } from 'react'
import { StyleSheet, View } from 'react-native'
import MapView, { Geojson, MapViewProps } from 'react-native-maps'
import Animated, { useSharedValue, useAnimatedStyle, withSequence, withTiming, runOnJS } from 'react-native-reanimated'
import { Colors } from '../constants/colors'

// Minimal world GeoJSON is bundled — simplified countries only (< 500 KB)
// In production, include the actual file at assets/world-countries.json
const WORLD_GEOJSON = require('../../assets/world-countries.json')

interface PulseEvent {
  country: string
  ts: number
}

interface WorldMapProps extends Partial<MapViewProps> {
  highlightedCountries?: string[]   // Countries reached by user's own chain (brighter)
  activeCountries?: string[]        // Countries with live hops (pulse animation)
  recentPulses?: PulseEvent[]       // New events to animate
  compact?: boolean                 // Smaller variant for Watch screen
}

export function WorldMap({ highlightedCountries = [], activeCountries = [], compact = false, ...rest }: WorldMapProps) {
  const mapRef = useRef<MapView>(null)

  const getCountryStyle = useCallback((feature: { properties: { ISO_A2: string } }) => {
    const code = feature.properties?.ISO_A2
    if (highlightedCountries.includes(code)) {
      return {
        fillColor: Colors.accent,
        strokeColor: Colors.accent,
        strokeWidth: 0.5,
        fillOpacity: 0.5,
      }
    }
    if (activeCountries.includes(code)) {
      return {
        fillColor: Colors.mapPulse,
        strokeColor: Colors.accent,
        strokeWidth: 0.3,
        fillOpacity: 0.3,
      }
    }
    return {
      fillColor: Colors.border,
      strokeColor: Colors.textSecondary,
      strokeWidth: 0.2,
      fillOpacity: 0.4,
    }
  }, [highlightedCountries, activeCountries])

  return (
    <View style={[styles.container, compact && styles.compact]}>
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={{
          latitude: 20,
          longitude: 0,
          latitudeDelta: 120,
          longitudeDelta: 180,
        }}
        scrollEnabled={false}
        zoomEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
        mapType="none"
        customMapStyle={MINIMAL_MAP_STYLE}
        {...rest}
      >
        <Geojson
          geojson={WORLD_GEOJSON}
          strokeColor={Colors.border}
          fillColor={Colors.border}
          strokeWidth={0.3}
          tappable={false}
        />
      </MapView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: Colors.background,
  },
  compact: {
    aspectRatio: 2,
  },
  map: {
    flex: 1,
  },
})

// Minimal map style: no labels, no roads, just land masses
const MINIMAL_MAP_STYLE = [
  { elementType: 'labels', stylers: [{ visibility: 'off' }] },
  { featureType: 'road', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', stylers: [{ color: '#FAFAF8' }] },
  { featureType: 'landscape', stylers: [{ color: '#F0EFE8' }] },
  { featureType: 'administrative', elementType: 'geometry.stroke', stylers: [{ color: '#D8D8D0' }] },
]
