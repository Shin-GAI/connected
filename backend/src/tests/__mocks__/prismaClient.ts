// Minimal Prisma client mock for unit tests.
// Integration tests should use a real test database.

const createMockModel = () => ({
  findUnique: jest.fn().mockResolvedValue(null),
  findFirst: jest.fn().mockResolvedValue(null),
  findMany: jest.fn().mockResolvedValue([]),
  create: jest.fn().mockResolvedValue({ id: 'mock-id' }),
  createMany: jest.fn().mockResolvedValue({ count: 0 }),
  update: jest.fn().mockResolvedValue({ id: 'mock-id' }),
  upsert: jest.fn().mockResolvedValue({ id: 'mock-id' }),
  delete: jest.fn().mockResolvedValue({ id: 'mock-id' }),
  count: jest.fn().mockResolvedValue(0),
})

export const PrismaClient = jest.fn().mockImplementation(() => ({
  user: createMockModel(),
  sentence: createMockModel(),
  chain: createMockModel(),
  hop: createMockModel(),
  dailyStats: createMockModel(),
  report: createMockModel(),
  event: createMockModel(),
  $transaction: jest.fn().mockImplementation((fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      user: createMockModel(),
      sentence: createMockModel(),
      chain: createMockModel(),
      hop: createMockModel(),
      dailyStats: createMockModel(),
      report: createMockModel(),
      event: createMockModel(),
    })
  ),
  $disconnect: jest.fn(),
}))

// Re-export enums used in the app
export enum ChainMode { PULSE = 'PULSE', CHAIN = 'CHAIN' }
export enum ChainStatus {
  ACTIVE = 'ACTIVE',
  ENDED_REST = 'ENDED_REST',
  ENDED_TIMEOUT = 'ENDED_TIMEOUT',
  ENDED_NATURAL = 'ENDED_NATURAL',
}
export enum HopStatus {
  PENDING = 'PENDING',
  PASSED = 'PASSED',
  RESTED = 'RESTED',
  TIMED_OUT = 'TIMED_OUT',
}
