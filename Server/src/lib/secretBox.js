import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { env } from '../config/env.js'

/**
 * Encrypts small secrets (Google refresh tokens, upload session links) before they are stored.
 * AES-256-GCM with STORAGE_TOKEN_KEY; the stored text is "v1.<iv>.<tag>.<data>" in base64url.
 * A changed or wrong key makes decryption fail instead of returning garbage.
 */
const VERSION = 'v1'

function key() {
  if (!env.STORAGE_TOKEN_KEY) throw new Error('STORAGE_TOKEN_KEY is not set')
  return Buffer.from(env.STORAGE_TOKEN_KEY, 'hex')
}

export function seal(plain) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key(), iv)
  const data = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()])
  return [VERSION, iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), data.toString('base64url')].join('.')
}

export function open(sealed) {
  const [version, iv, tag, data] = String(sealed).split('.')
  if (version !== VERSION || !iv || !tag || !data) throw new Error('Unreadable secret')
  const decipher = createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64url'))
  decipher.setAuthTag(Buffer.from(tag, 'base64url'))
  return Buffer.concat([decipher.update(Buffer.from(data, 'base64url')), decipher.final()]).toString('utf8')
}

/** One-way hash for values that are only ever compared (OAuth state, download tickets). */
export const sha256 = (value) => createHash('sha256').update(String(value)).digest('hex')

/** Random URL-safe token. */
export const randomToken = (bytes = 32) => randomBytes(bytes).toString('base64url')
