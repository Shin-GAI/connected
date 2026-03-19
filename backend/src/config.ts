export const config = {
  port: parseInt(process.env.PORT ?? '3000', 10),
  databaseUrl: process.env.DATABASE_URL ?? '',
  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
  nodeEnv: process.env.NODE_ENV ?? 'development',

  chain: {
    ttlHours: 24,
    pulse: {
      branchFactor: 3,
      actionWindowSec: 600, // 10 minutes
      maxDepth: 8,
    },
    chain: {
      branchFactor: 1,
      actionWindowSec: 1800, // 30 minutes
      maxDepth: 50,
    },
  },

  activeUserWindowMs: 30 * 60 * 1000,      // 30 minutes
  veryActiveUserWindowMs: 5 * 60 * 1000,    // 5 minutes
  restTokenTtlSec: 30,

  stats: {
    expiryDays: 7,
  },

  retention: {
    sentenceTextPurgeHours: 48,
    hopPurgeHoursAfterChainEnd: 72,
    reportPurgeDays: 30,
    pushTokenInactivityDays: 90,
  },

  rateLimit: {
    defaultMax: 100,
    defaultWindow: 60 * 1000, // 1 minute
  },

  contentFilter: {
    perspectiveApiKey: process.env.PERSPECTIVE_API_KEY,
    toxicityThreshold: 0.85,
  },

  cdn: {
    shareCardBaseUrl: process.env.CDN_BASE_URL ?? 'https://cdn.connected.app/cards',
    shareCardExpiryDays: 7,
  },
} as const
