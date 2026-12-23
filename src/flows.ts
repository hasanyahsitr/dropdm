import { type Account, type Env, readAccount, random } from './storage'
import { type Rule, type Options } from './automations'
import { blocked, now, remember, touch } from './contacts'
import { describe, graph, transmit } from './graph'
import type { Detail } from './webhook-log'

import type { Dispatcher } from './dispatcher'
export type Session = { services?: Dispatcher; db: D1Database; auth: Account; origin: string }
type Log = {
  id: number
  user_id: string
  username: string
  comment_id: string
  automation_id: number
  automation_name: string
  payload: string
  followup: string
}
type Flow = Log & {
  stage: string
  branch: number
  config: string
  expires: number
  visited: number | null
  destination: string
  link_key: string
}
const view = `SELECT l.id,l.recipient AS user_id,l.automation_id,l.automation_name,l.username,l.comment_id,l.payload,l.followup,
  j.stage,j.branch,j.config,j.expires,j.visited,j.destination,j.link_key
  FROM deliveries l JOIN journeys j ON j.opening=l.id JOIN automations a ON a.id=l.automation_id
  WHERE l.step=1 AND l.status='sent' AND a.active=1 AND j.account=?`
const render = (s: string, l: Log) => s.replaceAll('{username}', () => l.username)
const errorNote = async (db: D1Database, id: number, err: unknown) =>
  db
    .prepare("UPDATE journeys SET stage='failed',due=NULL,error=? WHERE opening=?")
    .bind(describe(err), id)
    .run()
async function allowed(db: D1Database, l: Log) {
  return !!(await db.prepare(`SELECT 1 FROM automations WHERE id=?1 AND active=1
      AND NOT EXISTS(SELECT 1 FROM opt_outs WHERE user_id=?2)
      AND NOT EXISTS(SELECT 1 FROM contacts WHERE user_id=?2 AND paused=1)`)
    .bind(l.automation_id, l.user_id).first())
}
async function tracked(ctx: Session, id: number, text: string, enabled: boolean) {
  const url = enabled ? text.match(/https:\/\/[^\s<>"']+/i)?.[0].replace(/[.,!?;)\]]+$/, '') : null
  if (!url || !URL.canParse(url) || new URL(url).username || new URL(url).password || url.length > 2048)
    return text
  const key = random()
  const changed = text.replace(url, ctx.origin + '/r/' + key)
  if (changed.length > 1000) return text
  await ctx.db
    .prepare('UPDATE journeys SET destination=?, link_key=? WHERE opening=?')
    .bind(new URL(url).href, key, id)
    .run()
  return changed
}
async function deliver(
  ctx: Session,
  l: Log,
  text: string,
  buttons: { title: string; payload: string }[],
  trace: Detail,
  comment = false,
  expires = 0,
) {
  trace.log = l.id
  trace.rule = l.automation_id
  let error = null
  try {
    if (expires && expires <= now()) error = 'Expired'
    else if (!(await allowed(ctx.db, l))) error = 'Paused / STOP'
    else
      await transmit(
        ctx.auth,
        comment ? { comment_id: l.comment_id } : { id: l.user_id },
        text,
        buttons,
        trace,
        async () => (!expires || expires > now()) && (await allowed(ctx.db, l)),
      )
  } catch (e) {
    error = describe(e)
  }
  await ctx.db
    .prepare('UPDATE sent_logs SET status=?,error=?,created_at=unixepoch() WHERE id=?')
    .bind(error ? 'error' : 'sent', error, l.id)
    .run()
  if (error) return 'send_error'
  await remember(ctx.db, l.user_id, 'auto', text)
  return 'sent'
}

export async function startFlow(
  ctx: Session,
  rule: Rule,
  user: string,
  username: string,
  source: string,
  comment: boolean,
  trace: Detail,
  incoming: string,
  expires = 0,
) {
  const { db, auth } = ctx,
    o = rule.options
  trace.rule = rule.id
  const stop = await blocked(db, user)
  if (stop) return stop
  const row = await db
    .prepare(
      `INSERT OR IGNORE INTO sent_logs(automation_id,automation_name,comment_id,user_id,username,step,payload,followup)
    SELECT ?,?,?,CASE WHEN EXISTS (SELECT 1 FROM sent_logs WHERE user_id=? AND automation_id=? AND step=1)
      THEN ?||':'||? ELSE ? END,?,1,?,?
    WHERE NOT EXISTS(SELECT 1 FROM opt_outs WHERE user_id=?)
    AND NOT EXISTS(SELECT 1 FROM deliveries WHERE recipient=? AND automation_id=? AND step=1
      AND ((status='pending' AND created_at>unixepoch()-86400) OR (status='sent' AND (?=0 OR created_at>unixepoch()-?))))
    RETURNING *`,
    )
    .bind(
      rule.id,
      rule.name,
      source,
      user,
      rule.id,
      user,
      source,
      user,
      username,
      rule.button ? 'odm_' + random() : null,
      rule.followup,
      user,
      user,
      rule.id,
      o.repeat_hours,
      o.repeat_hours * 3600,
    )
    .first<Log>()
  if (!row) return 'duplicate'
  row.user_id = user
  const event = {
    user_id: user,
    username,
    automation_id: rule.id,
    automation_name: rule.name,
    message: incoming.slice(0, 500),
  }
  ctx.services?.emit('automation.triggered', event)
  const b = !!o.alternate && crypto.getRandomValues(new Uint8Array(1))[0] < 128
  await db
    .prepare('INSERT INTO journeys(opening,account,config,variant) VALUES(?,?,?,?)')
    .bind(row.id, auth.account, JSON.stringify(o), b ? 'B' : 'A')
    .run()
  const text = await tracked(
    ctx,
    row.id,
    render(b ? o.alternate : rule.opening, row),
    o.track && !rule.button,
  )
  const buttons = rule.button ? [{ title: rule.button, payload: row.payload }] : []
  if (o.choice) buttons.push({ title: o.choice, payload: row.payload + '_b' })
  const result = await deliver(ctx, row, text, buttons, trace, comment, expires)
  if (result !== 'sent') return result
  const added = await touch(db, user, username, 0, o.tag)
  if (added) ctx.services?.emit('tag.added', { ...event, tag: o.tag })
  if (comment && o.replies && (await allowed(db, row))) {
    const replies = o.replies
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
    const message = render(replies[crypto.getRandomValues(new Uint32Array(1))[0] % replies.length], row)
    // Only the winner of the unique opening reservation can reach this call.
    try {
      const res = await graph(auth, source + '/replies', { message })
      if (!res.id) throw new Error()
      trace.publicReply = 'sent'
      await db.prepare("UPDATE journeys SET public_status='sent' WHERE opening=?").bind(row.id).run()
    } catch (e) {
      trace.publicReply = 'error'
      await db
        .prepare("UPDATE journeys SET public_status='error',error=? WHERE opening=?")
        .bind(describe(e), row.id)
        .run()
    }
  }
  return result
}

async function finalMessage(ctx: Session, l: Flow, trace: Detail) {
  const { db } = ctx,
    o = JSON.parse(l.config) as Options
  const row = await db
    .prepare(
      `INSERT OR IGNORE INTO sent_logs(automation_id,automation_name,comment_id,user_id,username,step,followup)
    SELECT automation_id,automation_name,comment_id,user_id,username,2,followup FROM sent_logs
    WHERE id=? AND NOT EXISTS(SELECT 1 FROM opt_outs WHERE user_id=?) RETURNING *`,
    )
    .bind(l.id, l.user_id)
    .first<Log>()
  if (!row) return 'no_reply'
  const text = await tracked(ctx, l.id, render(l.branch === 2 ? o.answer : l.followup, l), o.track)
  row.user_id = l.user_id
  const result = await deliver(ctx, row, text, [], trace, false, l.expires)
  await db
    .prepare(
      `UPDATE journeys SET stage=CASE WHEN ?='sent' AND ?<>'' AND destination IS NOT NULL AND visited IS NULL THEN 'reminder' ELSE ? END,
    due=CASE WHEN ?='sent' AND ?<>'' AND destination IS NOT NULL AND visited IS NULL THEN unixepoch()+? ELSE NULL END WHERE opening=?`,
    )
    .bind(result, o.reminder || '', result, result, o.reminder || '', (o.minutes || 0) * 60, l.id)
    .run()
  return result
}

async function advance(ctx: Session, l: Flow, trace: Detail) {
  const { db, auth } = ctx,
    o = JSON.parse(l.config) as Options
  if (!(await allowed(db, l))) return 'paused'
  if (o.gate && l.stage !== 'email') {
    let follows
    try {
      follows = (await graph(auth, l.user_id + '?fields=is_user_follow_business'))
        .is_user_follow_business
    } catch {}
    const state = typeof follows !== 'boolean' ? 'unknown' : follows ? 'following' : 'not_following'
    const passes = state === 'following' || (state === 'unknown' && o.fail_open !== false)
    const invite = state === 'not_following' && l.stage === 'open'
    await db
      .prepare('UPDATE journeys SET gate_status=?,stage=? WHERE opening=?')
      .bind(state, invite ? 'retry' : passes ? 'working' : state, l.id)
      .run()
    if (invite && (await allowed(db, l))) {
      await transmit(
        auth,
        { id: l.user_id },
        o.gate,
        [{ title: o.retry, payload: l.payload + '_retry' }],
        trace,
      )
      await remember(db, l.user_id, 'auto', o.gate, undefined, 'gate')
      return 'invited'
    }
    if (!passes) return state
  }
  if (o.email && l.stage !== 'email') {
    const prompt =
      o.email +
      (o.lang === 'en'
        ? ' Reply with your email only if you consent to storing it for this purpose. Send SKIP to continue without sharing.'
        : ' Bu amaçla saklanmasına izin veriyorsan e-posta adresini yaz. Paylaşmadan devam etmek için GEÇ yaz.')
    await db.batch([
      db
        .prepare(
          "UPDATE journeys SET stage='cancelled' WHERE stage='email' AND opening IN (SELECT id FROM deliveries WHERE recipient=?)",
        )
        .bind(l.user_id),
      db.prepare("UPDATE journeys SET stage='email' WHERE opening=?").bind(l.id),
    ])
    if (!(await allowed(db, l))) return 'paused'
    await transmit(auth, { id: l.user_id }, prompt, [], trace)
    await remember(db, l.user_id, 'auto', prompt, undefined, 'email')
    return 'email'
  }
  if (o.delay) {
    await db
      .prepare("UPDATE journeys SET stage='delay',due=unixepoch()+? WHERE opening=?")
      .bind(o.delay * 60, l.id)
      .run()
    return 'delay'
  }
  return finalMessage(ctx, l, trace)
}

export async function continueFlow(
  ctx: Session,
  user: string,
  payload: string,
  text: string,
  instant: number,
  trace: Detail,
) {
  const { db, auth } = ctx
  const retry = payload.endsWith('_retry'),
    branch = payload.endsWith('_b') ? 2 : 1
  const key = payload.replace(/_(retry|b)$/, '')
  if (payload && !/^odm_[0-9a-f]{32}$/.test(key)) return 'no_reply'
  if (payload) {
    // An opening created on v0.1 may still receive its first Quick Reply.
    await db
      .prepare(
        `INSERT OR IGNORE INTO journeys(opening,account,config)
      SELECT id,?,'{}' FROM deliveries WHERE recipient=? AND payload=? AND step=1 AND status='sent'`,
      )
      .bind(auth.account, user, key)
      .run()
  }
  const l = await db
    .prepare(
      view +
        (payload
          ? ' AND l.recipient=? AND l.payload=?'
          : " AND l.recipient=? AND j.stage='email' AND j.expires>unixepoch() ORDER BY l.id DESC LIMIT 1"),
    )
    .bind(auth.account, user, ...(payload ? [key] : []))
    .first<Flow>()
  if (!l) return payload ? 'no_reply' : null
  const o = JSON.parse(l.config) as Options
  const expected = !payload ? 'email' : retry ? 'retry' : 'open'
  if (l.stage !== expected || (branch === 2 && !o.choice)) return 'no_reply'
  trace.rule = l.automation_id
  const skip = /^(geç|skip)$/iu.test(text)
  if (!payload && !skip && !(text.length <= 254 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(text)))
    return 'email_wait'
  const claimed = await db
    .prepare(
      `UPDATE journeys SET stage='working',branch=coalesce(branch,?),clicked_at=coalesce(clicked_at,unixepoch()),expires=?
    WHERE opening=? AND stage=? RETURNING opening`,
    )
    .bind(branch, instant + 86400, l.id, expected)
    .first()
  if (!claimed) return 'no_reply'
  l.expires = instant + 86400
  if (expected === 'open') l.branch = branch
  try {
    const data = {
      user_id: user,
      username: l.username,
      automation_id: l.automation_id,
      automation_name: l.automation_name,
      message: text.slice(0, 500),
    }
    if (payload) ctx.services?.emit('button.clicked', data)
    if (!payload && !skip) {
      await db
        .prepare('UPDATE contacts SET email=?,consent_at=unixepoch() WHERE user_id=?')
        .bind(text, user)
        .run()
      ctx.services?.emit('email.collected', { ...data, email: text })
    }
    return await advance(ctx, l, trace)
  } catch (e) {
    await errorNote(db, l.id, e)
    return 'send_error'
  }
}

export async function runJobs(env: Env, origin: string) {
  const db = env.DB
  const jobs = await db
    .prepare(`SELECT opening,stage FROM journeys WHERE due<=unixepoch() ORDER BY due,opening LIMIT 6`)
    .all<{ opening: number; stage: string }>()
  if (!jobs.results.length) return
  const auth = await readAccount(env)
  if (!auth) return
  for (const job of jobs.results) {
    // Reserve D1 budget for the complete send, retry check, result and usage flush.
    if ((env.queries?.() || 0) > (job.stage === 'delay' ? 29 : 35)) return
    const claimed = await db
      .prepare(
        `UPDATE journeys SET due=NULL,stage='processing' WHERE opening=? AND due<=unixepoch() AND stage=?
        AND NOT EXISTS(SELECT 1 FROM settings WHERE key='access_pause'
          OR (key='queue_until' AND CAST(value AS INTEGER)>unixepoch())) RETURNING opening`,
      )
      .bind(job.opening, job.stage)
      .first()
    if (!claimed) continue
    try {
      const l = await db
        .prepare(view + ' AND l.id=?')
        .bind(auth.account, job.opening)
        .first<Flow>()
      if (
        !l ||
        l.expires <= now() ||
        !(await allowed(db, l)) ||
        (job.stage === 'reminder' && l.visited)
      ) {
        await db.prepare("UPDATE journeys SET stage='cancelled' WHERE opening=?").bind(job.opening).run()
        continue
      }
      if (job.stage === 'delay') {
        await finalMessage({ db, auth, origin }, l, { event: 'messaging', result: 'delay' })
      } else if (job.stage === 'reminder') {
        const o = JSON.parse(l.config) as Options
        const text = o.reminder.replaceAll('{link}', origin + '/r/' + l.link_key)
        if (
          !(await db
            .prepare(
              'SELECT 1 FROM journeys WHERE opening=? AND visited IS NULL AND expires>unixepoch()',
            )
            .bind(l.id)
            .first())
        )
          continue
        await transmit(auth, { id: l.user_id }, text)
        await db.prepare("UPDATE journeys SET stage='reminded' WHERE opening=?").bind(l.id).run()
        await remember(db, l.user_id, 'auto', text, undefined, 'reminder')
      }
    } catch (e) {
      await errorNote(db, job.opening, e)
    }
  }
}
