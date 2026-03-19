import Redis from 'ioredis'
import { config } from './config'

export const redis = new Redis(config.redisUrl, {
  maxRetriesPerRequest: 3,
  lazyConnect: true,
})

redis.on('error', (err) => {
  console.error('[Redis] Connection error:', err.message)
})

// Pub/Sub client for SSE map events
export const redisPub = new Redis(config.redisUrl, { lazyConnect: true })
export const redisSub = new Redis(config.redisUrl, { lazyConnect: true })

export const ACTIVE_USERS_KEY = 'active_users'
export const MAP_EVENTS_CHANNEL = 'map:country_hop'
export const DAILY_WRAP_PREFIX = 'daily_wrap:'
export const REST_TOKEN_PREFIX = 'rest_token:'
export const RATE_LIMIT_PREFIX = 'rl:'
