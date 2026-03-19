import { Queue } from 'bullmq'
import { config } from '../config'

const connection = {
  host: new URL(config.redisUrl).hostname,
  port: parseInt(new URL(config.redisUrl).port || '6379', 10),
  password: new URL(config.redisUrl).password || undefined,
}

export const timeoutQueue = new Queue('hop-timeout', { connection })
export const shareCardQueue = new Queue('share-card', { connection })
export const maintenanceQueue = new Queue('maintenance', { connection })

// Register repeating maintenance jobs (idempotent — safe to call on startup)
export async function registerRepeatableJobs(): Promise<void> {
  // Safety-net timeout sweep: every 2 minutes
  await maintenanceQueue.add(
    'timeout_sweep',
    {},
    {
      repeat: { every: 2 * 60 * 1000 },
      jobId: 'timeout_sweep_repeat',
      removeOnComplete: true,
    }
  )

  // Daily wrap generation: 01:00 UTC every day
  await maintenanceQueue.add(
    'daily_wrap',
    {},
    {
      repeat: { cron: '0 1 * * *' },
      jobId: 'daily_wrap_repeat',
      removeOnComplete: true,
    }
  )

  // Active pool prune: every minute
  await maintenanceQueue.add(
    'prune_active_pool',
    {},
    {
      repeat: { every: 60 * 1000 },
      jobId: 'prune_active_pool_repeat',
      removeOnComplete: true,
    }
  )

  // Expire old chains (24h+): every 5 minutes
  await maintenanceQueue.add(
    'expire_chains',
    {},
    {
      repeat: { every: 5 * 60 * 1000 },
      jobId: 'expire_chains_repeat',
      removeOnComplete: true,
    }
  )
}
