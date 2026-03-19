import { PrismaClient } from '@prisma/client'

declare global {
  // Prevent multiple instances in development hot-reloading
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined
}

export const db = global.__prisma ?? new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
})

if (process.env.NODE_ENV === 'development') {
  global.__prisma = db
}
