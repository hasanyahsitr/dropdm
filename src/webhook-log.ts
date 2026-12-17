export type Detail = {
  event: 'messaging' | 'comments' | 'other' | 'entry'
  result: string
  idField?: 'id' | 'comment_id'
  publicReply?: 'sent' | 'error'
  mediaError?: boolean
  rule?: number
  log?: number
  graph?: 'instagram' | 'facebook'
  metaStatus?: number
  retried?: boolean
  reason?: string
  code?: number
  subcode?: number
}
export type Receipt = {
  bytes: number
  signature: 'unchecked' | 'missing' | 'malformed' | 'mismatch' | 'verified'
}

export async function recentWebhooks(db: D1Database) {
  const rows = await db
    .prepare('SELECT * FROM webhook_logs ORDER BY id DESC LIMIT 20')
    .all<{ details: string }>()
  return rows.results.map((row) => ({ ...row, details: JSON.parse(row.details) }))
}

// Reserve the receipt before acknowledging delivery. A terminated waitUntil leaves a visible pending row.
export async function record(db: D1Database, receipt: Receipt, status: number, result: string) {
  try {
    const [insert] = await db.batch<{ id: number }>([
      db
        .prepare(
          'INSERT INTO webhook_logs(http_status,bytes,signature,result) VALUES(?,?,?,?) RETURNING id',
        )
        .bind(status, receipt.bytes, receipt.signature, result),
      db.prepare(
        'DELETE FROM webhook_logs WHERE id < (SELECT id FROM webhook_logs ORDER BY id DESC LIMIT 1 OFFSET 19)',
      ),
    ])
    return insert.results[0].id
  } catch {
    console.error('Webhook receipt failed', status, receipt.signature, result)
    return null
  }
}

export async function finish(db: D1Database, id: number | null, details: Detail[]) {
  const failure = (d: Detail) => ['send_error', 'process_error'].includes(d.result)
  const first = details.find(failure) ?? details.find((d) => d.result === 'sent') ?? details[0]
  const result = first?.result ?? 'empty'
  if (id === null) return
  // Bound each batch summary, retaining failures first.
  const sample = details
    .filter(failure)
    .concat(details.filter((d) => !failure(d)))
    .slice(0, 20)
  try {
    await db
      .prepare('UPDATE webhook_logs SET result=?, details=? WHERE id=?')
      .bind(result, JSON.stringify(sample), id)
      .run()
  } catch {
    console.error('Webhook result update failed', id, result)
  }
}
