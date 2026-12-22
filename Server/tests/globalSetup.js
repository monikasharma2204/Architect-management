import { execSync } from 'node:child_process'
import pg from 'pg'

/** Recreates the test database schema and seeds it. Refuses to run on a database whose name lacks "test". */
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL
  if (!url) throw new Error('Set TEST_DATABASE_URL (a separate, empty PostgreSQL database whose name contains "test") to run the tests.')
  const name = new URL(url).pathname.slice(1)
  if (!/test/i.test(name)) throw new Error(`Refusing to reset "${name}": the test database name must contain "test".`)

  const client = new pg.Client({ connectionString: url })
  await client.connect()
  await client.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;')
  await client.end()

  const env = { ...process.env, DATABASE_URL: url }
  execSync('npx prisma migrate deploy', { env, stdio: 'ignore' })
  execSync('node prisma/seed.js', { env, stdio: 'ignore' })
}
