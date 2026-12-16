// Local Miniflare entry point only. Include D1 work done after the HTTP response.
import worker from '../.smoke/index.js'

export default {
  async fetch(request, env) {
    const jobs = []
    let reads = 0, writes = 0
    function count(result) {
      reads += result.meta.rows_read
      writes += result.meta.rows_written
      return result
    }
    const wrap = (stmt) => ({
      stmt,
      bind: (...values) => wrap(stmt.bind(...values)),
      run: async () => count(await stmt.run()),
      all: async () => count(await stmt.all()),
      // first() hides meta. Execute the same SQL and pick its first result.
      async first(column) {
        const [row] = (await this.all()).results
        return (column ? row?.[column] : row) ?? null
      },
    })
    const DB = {
      prepare: (sql) => wrap(env.DB.prepare(sql)),
      batch: async (items) => (await env.DB.batch(items.map((s) => s.stmt))).map(count),
    }
    const response = await worker.fetch(request, { ...env, DB }, {
      waitUntil: (job) => jobs.push(job),
    })
    for (const job of jobs) await job
    const copy = new Response(response.body, response)
    copy.headers.set('x-reads', String(reads))
    copy.headers.set('x-writes', String(writes))
    return copy
  },
}
