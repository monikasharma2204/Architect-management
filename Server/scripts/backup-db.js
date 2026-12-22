/**
 * Database backup: `npm run db:backup`
 *
 * Writes a compressed pg_dump (custom format) of DATABASE_URL to BACKUP_DIR (default ./backups) and keeps
 * the newest BACKUP_KEEP files (default 14). Schedule it nightly (Windows Task Scheduler or cron) and copy
 * the folder off the server. Needs PostgreSQL's pg_dump on the PATH.
 *
 * Restore into an empty database:
 *   pg_restore --clean --if-exists --no-owner -d "<database url>" backups/<file>.dump
 *
 * Files themselves live in each project's Google Drive; this backup holds their metadata and Drive ids.
 */
import 'dotenv/config'
import { spawnSync } from 'node:child_process'
import { mkdirSync, readdirSync, rmSync } from 'node:fs'
import path from 'node:path'

const url = process.env.DATABASE_URL
if (!url) {
  console.error('DATABASE_URL is not set')
  process.exit(1)
}
const dir = path.resolve(process.env.BACKUP_DIR ?? 'backups')
const keep = Number(process.env.BACKUP_KEEP ?? 14)
mkdirSync(dir, { recursive: true })

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
const file = path.join(dir, `aditya-${stamp}.dump`)
const result = spawnSync('pg_dump', ['--format=custom', '--no-owner', `--file=${file}`, url.split('?')[0]], { stdio: 'inherit' })
if (result.error || result.status !== 0) {
  console.error('Backup failed. Is pg_dump installed and on the PATH?', result.error?.message ?? '')
  process.exit(1)
}
console.log(`Backup written: ${file}`)

const old = readdirSync(dir)
  .filter((name) => name.startsWith('aditya-') && name.endsWith('.dump'))
  .sort()
  .reverse()
  .slice(keep)
for (const name of old) rmSync(path.join(dir, name))
if (old.length) console.log(`Removed ${old.length} older backup(s); keeping ${keep}.`)
