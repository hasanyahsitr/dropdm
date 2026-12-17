export const triggers = [
  'comment',
  'dm',
  'default',
  'story',
  'mention',
  'starter',
  'ref',
  'live',
  'ad',
] as const
export type Options = {
  trigger: (typeof triggers)[number]
  exclude: string
  any: boolean
  next: number
  replies: string
  fail_open: boolean
  repeat_hours: number
  gate: string
  retry: string
  alternate: string
  choice: string
  answer: string
  email: string
  tag: string
  track: boolean
  delay: number
  reminder: string
  minutes: number
  lang: 'tr' | 'en'
}
export type Rule = {
  options: Options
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
const contains = (words: string, text: string) =>
  words.split(',').some((k) => k.trim() && normalize(text).includes(normalize(k.trim())))
export const matches = (rule: Rule, media: string, text: string) =>
  (!rule.media_id || rule.media_id === media) &&
  !contains(rule.options.exclude, text) &&
  (rule.options.any || contains(rule.keywords, text))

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
type Row = Omit<Rule, 'options'> & { options: string }
export function decode(row: Row): Rule {
  return {
    ...row,
    options: {
      trigger: 'comment',
      exclude: '',
      fail_open: true,
      repeat_hours: 0,
      ...JSON.parse(row.options),
    },
  }
}
export async function list(db: D1Database, active = false) {
  const sql = active
    ? 'SELECT * FROM automations WHERE active=1 ORDER BY media_id IS NULL,id'
    : 'SELECT * FROM automations ORDER BY id DESC'
  return (await db.prepare(sql).all<Row>()).results.map(decode)
}
const minutes = (value: unknown) => {
  if (value == null || value === 0) return 0
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 5 || value > 1380)
    throw new Invalid()
  return value
}
function options(value: unknown, two: boolean): Options {
  const v = (value ?? {}) as Record<string, unknown>
  if (v.fail_open !== undefined && typeof v.fail_open !== 'boolean') throw new Invalid()
  const hours = v.repeat_hours ?? 0
  if (typeof hours !== 'number' || ![0, 1, 6, 12, 24, 72, 168, 720].includes(hours)) throw new Invalid()
  const trigger = (v.trigger ?? 'comment') as Options['trigger']
  if (!triggers.includes(trigger)) throw new Invalid()
  const str = (name: string, max = 1000) => field(v[name], max, true)
  const lang = v.lang === 'en' ? 'en' : 'tr'
  const o: Options = {
    trigger,
    lang,
    exclude: str('exclude', 500),
    any:
      ['default', 'mention'].includes(trigger) ||
      (!['ref', 'starter', 'ad'].includes(trigger) && v.any === true),
    next: trigger === 'comment' && v.next ? Math.floor(Date.now() / 1000) : 0,
    replies: trigger === 'comment' ? str('replies', 1500) : '',
    alternate: str('alternate'),
    tag: str('tag', 60),
    track: v.track === true,
    fail_open: v.fail_open !== false,
    repeat_hours: hours,
    gate: two ? str('gate') : '',
    retry: str('retry', 20) || (lang === 'tr' ? 'Tekrar kontrol et' : 'Check again'),
    choice: two ? str('choice', 20) : '',
    answer: two ? str('answer') : '',
    email: two ? str('email', 800) : '',
    delay: two ? minutes(v.delay) : 0,
    reminder: two ? str('reminder') : '',
    minutes: two ? minutes(v.minutes) : 0,
  }
  if (
    !!o.choice !== !!o.answer ||
    [o.retry, o.choice].some((s) => ['stop', 'durdur'].includes(normalize(s))) ||
    o.replies.split(/\r?\n/).length > 5 ||
    (!!o.reminder && (!o.track || !o.minutes || o.delay + o.minutes >= 1440))
  )
    throw new Invalid()
  return o
}
export async function prepareRule(db: D1Database, input: Record<string, unknown>, id?: number) {
  const button = field(input.button, 20, true)
  const followup = field(input.followup, 1000, true)
  const config = options(input.options, !!button)
  const media = config.trigger === 'comment' && !config.next ? field(input.media_id, 40, true) : ''
  if (id && config.next) {
    const old = await db
      .prepare("SELECT json_extract(options,'$.next') AS start FROM automations WHERE id=?")
      .bind(numeric(id))
      .first<number>('start')
    if (old) config.next = old
  }
  const keywords = config.any
    ? '*'
    : field(input.keywords, 500)
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean)
        .join(', ')
  if (
    (config.trigger === 'starter' && keywords.length > 80) ||
    (config.trigger === 'ref' && !/^[a-zA-Z0-9_-]{1,80}$/.test(keywords)) ||
    (config.trigger === 'ad' && !/^\d{1,40}$/.test(keywords))
  )
    throw new Invalid()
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
    keywords,
    field(input.opening, 1000),
    button || null,
    followup || null,
    Number(active),
    JSON.stringify(config),
  ]
  const query =
    id !== undefined
      ? db
          .prepare(
            'UPDATE automations SET name=?,media_id=?,keywords=?,opening=?,button=?,followup=?,active=?,options=? WHERE id=? RETURNING *',
          )
          .bind(...values, numeric(id))
      : db
          .prepare(
            'INSERT INTO automations(name,media_id,keywords,opening,button,followup,active,options) VALUES(?,?,?,?,?,?,?,?) RETURNING *',
          )
          .bind(...values)
  return query
}
export async function save(db: D1Database, input: Record<string, unknown>, id?: number) {
  const row = await (await prepareRule(db, input, id)).first<Row>()
  return row ? decode(row) : null
}
export async function toggle(db: D1Database, id: unknown, active: unknown) {
  if (typeof active !== 'boolean') throw new Invalid()
  const row = await db
    .prepare('UPDATE automations SET active=? WHERE id=? RETURNING *')
    .bind(Number(active), numeric(id))
    .first<Row>()
  return row ? decode(row) : null
}
export const stats = (db: D1Database) =>
  db
    .prepare(
      `
  SELECT COUNT(*) + (SELECT count(*) FROM extra_sends) AS total,
  COUNT(CASE WHEN created_at>=unixepoch()-86400 THEN 1 END) +
  (SELECT count(*) FROM extra_sends WHERE created_at>=unixepoch()-86400) AS today,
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
    FROM (
      SELECT created_at FROM sent_logs WHERE status='sent' AND created_at >= unixepoch('now','start of day','-29 days')
      UNION ALL SELECT created_at FROM extra_sends WHERE created_at >= unixepoch('now','start of day','-29 days')
    )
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
  SELECT l.id,l.automation_name,l.username,l.step,l.status,coalesce(l.error,j.error) AS error,l.created_at,
    j.stage,j.gate_status,j.public_status FROM sent_logs l LEFT JOIN journeys j ON l.id=j.opening ORDER BY l.id DESC LIMIT 50
`,
      )
      .all()
  ).results
