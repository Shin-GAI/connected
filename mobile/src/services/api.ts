import axios, { AxiosInstance } from 'axios'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { v4 as uuidv4 } from 'uuid'
import * as Crypto from 'expo-crypto'

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000/v1'
const DEVICE_ID_KEY = '@connected/device_uuid'

let deviceIdHash: string | null = null

/**
 * Gets or creates the device's pseudonymous identifier.
 * The raw UUID is stored locally; only the SHA-256 hash is ever sent to the server.
 */
export async function getDeviceIdHash(): Promise<string> {
  if (deviceIdHash) return deviceIdHash

  let uuid = await AsyncStorage.getItem(DEVICE_ID_KEY)
  if (!uuid) {
    uuid = uuidv4()
    await AsyncStorage.setItem(DEVICE_ID_KEY, uuid)
  }

  deviceIdHash = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    uuid
  )

  return deviceIdHash
}

let _client: AxiosInstance | null = null

async function getClient(): Promise<AxiosInstance> {
  if (_client) return _client

  const hash = await getDeviceIdHash()
  _client = axios.create({
    baseURL: API_BASE,
    timeout: 10_000,
    headers: {
      'Content-Type': 'application/json',
      'X-Device-Id': hash,
    },
  })

  // Request interceptor: always use latest hash
  _client.interceptors.request.use(async (config) => {
    config.headers['X-Device-Id'] = await getDeviceIdHash()
    return config
  })

  return _client
}

// ─── User ─────────────────────────────────────────────────────────────────────

export interface UserState {
  userId: string
  countryCode: string | null
  pushOptIn: boolean
  hasPendingHop: boolean
  hasActiveChain: boolean
  dailyWrapReady: boolean
}

export async function getMe(): Promise<UserState> {
  const client = await getClient()
  const { data } = await client.get<UserState>('/users/me')
  return data
}

export async function updateSettings(opts: {
  pushOptIn?: boolean
  pushToken?: string
}): Promise<void> {
  const client = await getClient()
  await client.patch('/users/me/settings', opts)
}

export interface DailyWrapData {
  totalSentPeople: number
  totalSentCountries: string[]
  totalCarriedPeople: number
  totalCarriedCountries: string[]
  variant: number
}

export async function getDailyWrap(): Promise<DailyWrapData | null> {
  const client = await getClient()
  const res = await client.get('/users/me/daily-wrap')
  if (res.status === 204) return null
  return res.data as DailyWrapData
}

// ─── Sentences ────────────────────────────────────────────────────────────────

export interface ThrowResult {
  sentenceId: string
  chainId: string
  sentenceText: string
  mode: 'PULSE' | 'CHAIN'
  expiresAt: string
  initialRecipientCount: number
}

export async function throwSentence(text: string, mode: 'PULSE' | 'CHAIN'): Promise<ThrowResult> {
  const client = await getClient()
  const { data } = await client.post<ThrowResult>('/sentences', { text, mode })
  return data
}

export interface WatchData {
  sentenceId: string
  chainId: string
  sentenceText: string
  mode: 'PULSE' | 'CHAIN'
  status: string
  expiresAt: string
  stats: {
    peopleReached: number
    countriesReached: string[]
    currentDepth: number
    liveHopCount: number
  }
  pathCountries: string[]
}

export async function watchSentence(sentenceId: string): Promise<WatchData> {
  const client = await getClient()
  const { data } = await client.get<WatchData>(`/sentences/${sentenceId}/watch`)
  return data
}

// ─── Hops ─────────────────────────────────────────────────────────────────────

export interface PendingHop {
  hopId: string
  sentenceText: string
  chainMode: 'PULSE' | 'CHAIN'
  expiresAt: string
  timeRemainingMs: number
  pathCountries: string[]
  depth: number
}

export async function getPendingHop(): Promise<PendingHop | null> {
  const client = await getClient()
  const res = await client.get('/hops/pending')
  if (res.status === 204) return null
  return res.data as PendingHop
}

export interface PassResult {
  success: boolean
  microcopyVariant: number
  nextHopCount: number
}

export async function passHop(hopId: string): Promise<PassResult> {
  const client = await getClient()
  const { data } = await client.post<PassResult>(`/hops/${hopId}/pass`)
  return data
}

export async function initiateRest(hopId: string): Promise<{ token: string; expiresIn: number }> {
  const client = await getClient()
  const { data } = await client.post(`/hops/${hopId}/rest/initiate`)
  return data
}

export async function confirmRest(
  hopId: string,
  token: string
): Promise<{ success: boolean; stats: { peopleReached: number; countriesReached: number } }> {
  const client = await getClient()
  const { data } = await client.post(`/hops/${hopId}/rest/confirm`, { token })
  return data
}

export async function reportHop(hopId: string, reason: 'harmful_content' | 'spam' | 'other'): Promise<void> {
  const client = await getClient()
  await client.post(`/hops/${hopId}/report`, { reason })
}

// ─── Map ──────────────────────────────────────────────────────────────────────

export interface MapHop {
  fromCountry: string | null
  toCountry: string | null
  ts: number
}

export async function getRecentMapHops(since?: number): Promise<{ hops: MapHop[]; since: number }> {
  const client = await getClient()
  const params = since ? { since: String(since) } : {}
  const { data } = await client.get('/map/recent', { params })
  return data
}

// ─── Share Card ───────────────────────────────────────────────────────────────

export interface ShareCardData {
  imageUrl: string | null
  stats: { sentPeople: number; sentCountries: number; carriedPeople: number; carriedCountries: number }
  variant: number
}

export async function getShareCard(chainId: string): Promise<ShareCardData> {
  const client = await getClient()
  const { data } = await client.get<ShareCardData>(`/chains/${chainId}/share-card`)
  return data
}
