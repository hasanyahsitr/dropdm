export type Rule = {
  id: number
  name: string
  media_id: string | null
  keywords: string
  opening: string
  button: string | null
  followup: string | null
  active: number
}
export const normalize = (text: string) =>
  text.normalize('NFC').toLocaleLowerCase('tr-TR').replaceAll('ı', 'i').replaceAll('i\u0307', 'i')
export const matches = (rule: Rule, media: string, text: string) =>
  (!rule.media_id || rule.media_id === media) &&
  rule.keywords.split(',').some((k) => normalize(text).includes(normalize(k.trim())))

export class Invalid extends Error {}
export function field(value: unknown, max: number, optional = false) {
  if (optional && (value == null || value === '')) return ''
  if (typeof value !== 'string') throw new Invalid()
  const trimmed = value.trim()
  if (!trimmed || trimmed.length > max) throw new Invalid()
  return trimmed
}
export function numeric(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) throw new Invalid()
  return value
}
export const list = async (db: D1Database) =>
  (await db.prepare('SELECT * FROM automations ORDER BY id DESC').all<Rule>()).results
export async function save(db: D1Database, input: Record<string, unknown>, id?: number) {
  const media = field(input.media_id, 40, true)
  const keywords = field(input.keywords, 500)
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean)
  const button = field(input.button, 20, true)
  const followup = field(input.followup, 1000, true)
  const active = input.active === undefined ? true : input.active
  if (
    (media && !/^\d+$/.test(media)) ||
    !keywords.length ||
    !!button !== !!followup ||
    ['stop', 'durdur'].includes(normalize(button)) ||
    typeof active !== 'boolean'
  )
    throw new Invalid()
  const values = [
    field(input.name, 80),
    media || null,
    keywords.join(', '),
    field(input.opening, 1000),
    button || null,
    followup || null,
    Number(active),
  ]
  if (id !== undefined) {
    return db
      .prepare(
        'UPDATE automations SET name=?,media_id=?,keywords=?,opening=?,button=?,followup=?,active=? WHERE id=? RETURNING *',
      )
      .bind(...values, numeric(id))
      .first<Rule>()
  }
  return db
    .prepare(
      'INSERT INTO automations(name,media_id,keywords,opening,button,followup,active) VALUES(?,?,?,?,?,?,?) RETURNING *',
    )
    .bind(...values)
    .first<Rule>()
}
export function toggle(db: D1Database, id: unknown, active: unknown) {
  if (typeof active !== 'boolean') throw new Invalid()
  return db
    .prepare('UPDATE automations SET active=? WHERE id=? RETURNING *')
    .bind(Number(active), numeric(id))
    .first<Rule>()
}
export const stats = (db: D1Database) =>
  db
    .prepare(
      `
  SELECT COUNT(*) AS total,COUNT(CASE WHEN created_at>=unixepoch()-86400 THEN 1 END) AS today,
  (SELECT COUNT(*) FROM automations WHERE active=1) AS active FROM sent_logs WHERE status='sent'
`,
    )
    .first()
// Use the complete 30-day window, independently of the recent log page.
export async function activity(db: D1Database) {
  const { results } = await db
    .prepare(
      `
    SELECT date(created_at, 'unixepoch') AS day, COUNT(*) AS sent
    FROM sent_logs
    WHERE status='sent' AND created_at >= unixepoch('now','start of day','-29 days')
    GROUP BY day ORDER BY day
  `,
    )
    .all<{ day: string; sent: number }>()
  return results
}

export const logs = async (db: D1Database) =>
  (
    await db
      .prepare(
        `
  SELECT id,automation_name,username,step,status,error,created_at FROM sent_logs ORDER BY id DESC LIMIT 50
`,
      )
      .all()
  ).results
