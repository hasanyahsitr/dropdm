import type { Env } from './storage'

// Use only aggregate counters, never SQL, parameters, paths or request bodies.
// first() omits D1 metadata, so read the same result via all().
export function meter(env: Env, http: boolean) {
  let reads = 0,
    queries = 0,
    writes = 0,
    size = 0
  const db = env.DB
  const count = <T>(result: D1Result<T>) => {
    reads += result.meta.rows_read
    writes += result.meta.rows_written
    size = Math.max(size, result.meta.size_after || 0)
    return result
  }
  const wrap = (stmt: D1PreparedStatement): D1PreparedStatement =>
    ({
      stmt,
      bind: (...args: unknown[]) => wrap(stmt.bind(...args)),
      run: async () => { queries++; return count(await stmt.run()) },
      all: async () => { queries++; return count(await stmt.all()) },
      async first(column?: string) {
        queries++
        const row = count(await stmt.all()).results[0]
        return (column ? row?.[column] : row) ?? null
      },
    }) as unknown as D1PreparedStatement
  const DB = {
    prepare: (sql: string) => wrap(db.prepare(sql)),
    batch: async (items: { stmt: D1PreparedStatement }[]) => {
      queries++
      return (await db.batch(items.map((item) => item.stmt))).map(count)
    },
  } as unknown as D1Database
  async function flush() {
    try {
      await db
        .prepare(
          `INSERT INTO daily_usage VALUES(date('now'),?,?,?,?)
        ON CONFLICT(day) DO UPDATE SET requests=requests+excluded.requests,
        reads=reads+excluded.reads,writes=writes+excluded.writes,
        bytes=CASE WHEN excluded.bytes=0 THEN bytes ELSE excluded.bytes END`,
        )
        .bind(Number(http), reads, writes + 1, size)
        .run()
    } catch {
      console.warn('Usage sample unavailable')
    }
  }
  return { measured: { ...env, DB, queries: () => queries }, flush }
}
