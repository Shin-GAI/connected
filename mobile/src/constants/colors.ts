export const Colors = {
  background: '#FAFAF8',
  surface: '#FFFFFF',
  textPrimary: '#1A1A1A',
  textSecondary: '#8A8A85',
  accent: '#C9A96E',
  passGreen: '#4CAF78',
  restBlue: '#6B8EAD',
  pulseOrange: '#E8845A',
  chainTeal: '#5B9E9A',
  mapPulse: 'rgba(201, 169, 110, 0.6)',
  border: '#E8E8E4',
  shimmer: '#EDEDE8',
  error: '#D95F5F',
} as const

export type ColorKey = keyof typeof Colors
