import { get, set, type Env } from './storage'
import { readConfig, telegram } from './integrations'

export async function usage(db: D1Database) {
  return (
    (await db
      .prepare("SELECT * FROM daily_usage WHERE day=date('now')")
      .first<{ requests: number; reads: number; writes: number; bytes: number }>()) ?? {
      requests: 0,
      reads: 0,
      writes: 0,
      bytes: 0,
    }
  )
}

export function classify(code: number, message: string) {
  if (/\bAPI access (?:is )?blocked\b/i.test(message)) return 'blocked'
  if ([190, 102, 401].includes(code)) return 'token'
  if ([10, 200, 403].includes(code)) return 'permission'
  if ([4, 17, 32, 613, 429].includes(code)) return 'limit'
  if (code === 100) return 'parameter'
  return 'unreachable'
}

async function notify(env: Env, status: string) {
  const db = env.DB
  const t = (await readConfig(env)).telegram
  if (!t.enabled || !t.alerts) return
  const old = await get(db, 'alarm')
  const u = await usage(db)
  const warning = u.requests >= 80000 || u.writes >= 80000 || u.reads >= 4000000 || u.bytes >= 400000000
  const code = status !== 'ok' ? status : warning ? 'quota' : 'ok'
  if (old === code) return
  // Reserve a transition once even if two webhooks fail at the same time.
  const changed = await db.prepare(`INSERT INTO settings(key,value) VALUES ('alarm',?)
    ON CONFLICT(key) DO UPDATE SET value=excluded.value WHERE settings.value IS ?`)
    .bind(code, old).run()
  if (!changed.meta.changes || (!old && code === 'ok')) return
  const recovered = old && !['quota','ok'].includes(old) && status === 'ok'
  const message = [
    recovered && 'Meta profiline erişim geri geldi. Test yorumu yap. / Meta profile access restored. Test a comment.',
    code === 'quota' && 'Yerel kota göstergesi %80 üzerinde / Usage at or above 80%',
    code === 'ok' && !recovered && 'Kullanım normal / Usage back to normal',
    status !== 'ok' && 'Meta bağlantısını kontrol et / Check Meta connection · ' + status,
  ].filter(Boolean).join('\n')
  try {
    await telegram(t, 'DropDM · ' + message)
  } catch {
    // Allow the next scheduled check to retry, without undoing a newer alert.
    if (old) await db.prepare("UPDATE settings SET value=? WHERE key='alarm' AND value=?").bind(old, code).run()
    else await db.prepare("DELETE FROM settings WHERE key='alarm' AND value=?").bind(code).run()
    throw new Error('telegram')
  }
}

export async function report(env: Env, status: string, code?: number) {
  const sample = { status, code, time: Math.floor(Date.now() / 1000) }
  await set(env.DB, 'monitor', JSON.stringify(sample))
  await notify(env, status).catch(() => console.warn('Connection alert unavailable'))
  return sample
}

export async function pause(env: Env, status: string, code: number, immediate = true) {
  const value = JSON.stringify({ status, code, time: Date.now() })
  const result = await env.DB.prepare("INSERT OR IGNORE INTO settings(key,value) VALUES ('access_pause',?)")
    .bind(value).run()
  if (immediate && result.meta.changes) await report(env, status, code)
}
