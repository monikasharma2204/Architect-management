import { defineConfig } from 'vitest/config'

/**
 * Tests run against a separate database (TEST_DATABASE_URL, e.g. …/aditya_test), never the dev one.
 * tests/globalSetup.js recreates its tables and seeds the catalogue before the run.
 * Google Drive is replaced by an in-memory fake, so no Google account is touched.
 */
const testDatabaseUrl = process.env.TEST_DATABASE_URL

export default defineConfig({
  test: {
    globalSetup: ['tests/globalSetup.js'],
    fileParallelism: false,
    testTimeout: 20000,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: testDatabaseUrl ?? '',
      CORS_ORIGINS: 'http://localhost:5174',
      JWT_ACCESS_SECRET: 'test-access-secret-0123456789',
      JWT_REFRESH_SECRET: 'test-refresh-secret-0123456789',
      STORAGE_TOKEN_KEY: '0'.repeat(64),
      STORAGE_DRIVER: 'fake',
    },
  },
})
