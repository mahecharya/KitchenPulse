import pg from 'pg'

pg.types.setTypeParser(20, Number)
pg.types.setTypeParser(1700, Number)
const pool = new pg.Pool({ max: 6, connectionTimeoutMillis: 5000, statement_timeout: 10000 })
pool.on('error', (err) => console.error('PostgreSQL connection error', err.code))

export async function transaction(begin, work) {
  const db = await pool.connect()
  try {
    await db.query(begin)
    const result = await work(db)
    await db.query('COMMIT')
    return result
  } catch (e) {
    await db.query('ROLLBACK')
    throw e
  } finally {
    db.release()
  }
}
