import schema from '../schema.sql'

export type Env = { DB: D1Database; ADMIN_PASSWORD: string; queries?: () => number }
export type App = { Bindings: Env }
type Credentials = { token: string; secret: string; account: string }
export type Account = Credentials & { readonly env: Env }

const bytes = new TextEncoder()
export const random = () => crypto.randomUUID().replaceAll('-', '')
const hex = (buf: ArrayBuffer) =>
  Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('')
export const digest = async (value: string) =>
  hex(await crypto.subtle.digest('SHA-256', bytes.encode(value)))
export const equal = (a: string, b: string) =>
  a.length === b.length && crypto.subtle.timingSafeEqual(bytes.encode(a), bytes.encode(b))
export async function hmac(key: string, data: string | ArrayBuffer) {
  const k = await crypto.subtle.importKey(
    'raw',
    bytes.encode(key),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  return hex(await crypto.subtle.sign('HMAC', k, typeof data === 'string' ? bytes.encode(data) : data))
}

let initialized = false
export async function init(db: D1Database) {
  if (initialized) return
  const queries = schema
    .replace(/^--.*$/gm, '')
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean)
  await db.batch([
    ...queries.map((sql) => db.prepare(sql)),
    db
      .prepare("INSERT OR IGNORE INTO settings(key,value) VALUES ('verify_token',?),('salt',?)")
      .bind(random(), random()),
  ])
  // Upgrade pre-v0.2 installations without rebuilding or replacing their rules.
  const columns = async () =>
    (await db.prepare('PRAGMA table_info(automations)').all<{ name: string }>()).results.some(
      (row) => row.name === 'options',
    )
  if (!(await columns())) {
    try {
      await db.prepare("ALTER TABLE automations ADD COLUMN options TEXT NOT NULL DEFAULT '{}'").run()
    } catch (error) {
      if (!(await columns())) throw error
    }
  }
  initialized = true
}
export const get = (db: D1Database, key: string) =>
  db.prepare('SELECT value FROM settings WHERE key=?').bind(key).first<string>('value')
export const set = (db: D1Database, key: string, value: string) =>
  db.prepare('INSERT OR REPLACE INTO settings(key,value) VALUES (?,?)').bind(key, value).run()

// ADMIN_PASSWORD should be a high-entropy password manager secret.
async function accountKey(env: Env, context: string) {
  const salt = await get(env.DB, 'salt')
  if (!salt) throw new Error('Missing salt')
  const base = await crypto.subtle.importKey('raw', bytes.encode(env.ADMIN_PASSWORD), 'HKDF', false, [
    'deriveKey',
  ])
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: bytes.encode(salt), info: bytes.encode(context) },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}
// This HKDF context must stay stable for existing encrypted accounts.
const legacy = 'opendm:account:v1'
export async function seal(env: Env, context: string, account: unknown) {
  return sealValue(await accountKey(env, context), account)
}
// One salt lookup per signed batch. Each event still gets a fresh IV.
export async function sealBatch(env: Env, context: string, values: unknown[]) {
  const key = await accountKey(env, context)
  return Promise.all(values.map(value => sealValue(key, value)))
}
async function sealValue(key: CryptoKey, account: unknown) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const sealed = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    bytes.encode(JSON.stringify(account)),
  )
  const data = new Uint8Array(sealed)
  let binary = String.fromCharCode(...iv)
  for (let i = 0; i < data.length; i += 8192)
    binary += String.fromCharCode(...data.subarray(i, i + 8192))
  return btoa(binary)
}
export async function saveAccount(env: Env, { token, secret, account }: Credentials) {
  const value = await seal(env, legacy, { token, secret, account })
  await env.DB.batch([
    env.DB.prepare("INSERT OR REPLACE INTO settings(key,value) VALUES ('account',?)").bind(value),
    env.DB.prepare("DELETE FROM settings WHERE key IN ('tested','test_failed','monitor')"),
  ])
}
export async function readAccount(env: Env): Promise<Account | null> {
  const value = await get(env.DB, 'account')
  if (!value) return null
  try {
    const account = await unseal<Credentials>(env, legacy, value)
    return Object.defineProperty(account, 'env', { value: env }) as Account
  } catch {
    return null
  }
}
export async function unseal<T>(env: Env, context: string, value: string): Promise<T> {
  const data = Uint8Array.from(atob(value), (ch) => ch.charCodeAt(0))
  const json = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: data.slice(0, 12) },
    await accountKey(env, context),
    data.slice(12),
  )
  return JSON.parse(new TextDecoder().decode(json))
}
