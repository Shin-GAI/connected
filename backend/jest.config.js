/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.test.ts'],
  moduleNameMapper: {
    '^@prisma/client$': '<rootDir>/src/tests/__mocks__/prismaClient.ts',
    '^ioredis$': '<rootDir>/src/tests/__mocks__/ioredis.ts',
    '^geoip-lite$': '<rootDir>/src/tests/__mocks__/geoip.ts',
    '^bad-words$': '<rootDir>/src/tests/__mocks__/badWords.ts',
  },
  collectCoverageFrom: ['src/**/*.ts', '!src/tests/**'],
}
