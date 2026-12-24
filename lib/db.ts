// Uma interface só para dois bancos: PostgreSQL (produção) e PGlite (PostgreSQL embutido, para rodar sem instalar nada).
import { mkdirSync } from 'node:fs'

export type Linha = Record<string, any>
export interface Conexao {
  query<T = Linha>(sql: string, params?: unknown[]): Promise<T[]>
  exec(sql: string): Promise<void>
}
export interface Banco extends Conexao {
  tx<T>(fn: (c: Conexao) => Promise<T>): Promise<T>
  fechar(): Promise<void>
}

const TIPO = { date: 1082, bigint: 20, numeric: 1700 }

async function abrirPostgres(url: string): Promise<Banco> {
  const { default: pg } = await import('pg')
  pg.types.setTypeParser(TIPO.date, (v) => v)
  pg.types.setTypeParser(TIPO.bigint, Number)
  pg.types.setTypeParser(TIPO.numeric, Number)
  const pool = new pg.Pool({ connectionString: url, max: 5 })
  const envolver = (c: { query: Function }): Conexao => ({
    query: async (sql, params = []) => (await c.query(sql, params)).rows,
    exec: async (sql) => { await c.query(sql) },
  })
  return {
    ...envolver(pool),
    async tx(fn) {
      const cliente = await pool.connect()
      try {
        await cliente.query('begin')
        const r = await fn(envolver(cliente))
        await cliente.query('commit')
        return r
      } catch (e) {
        await cliente.query('rollback')
        throw e
      } finally {
        cliente.release()
      }
    },
    fechar: () => pool.end(),
  }
}

async function abrirEmbutido(pasta?: string): Promise<Banco> {
  const { PGlite } = await import('@electric-sql/pglite')
  if (pasta) mkdirSync(pasta, { recursive: true })
  const parsers = { [TIPO.date]: (v: string) => v, [TIPO.bigint]: Number, [TIPO.numeric]: Number }
  const db = await PGlite.create({ dataDir: pasta, parsers })
  const envolver = (c: { query: Function; exec: Function }): Conexao => ({
    query: async (sql, params = []) => (await c.query(sql, params)).rows,
    exec: async (sql) => { await c.exec(sql) },
  })
  return {
    ...envolver(db),
    tx: (fn) => db.transaction((t) => fn(envolver(t))) as Promise<any>,
    fechar: () => db.close(),
  }
}

// O Next recarrega módulos em desenvolvimento; globalThis evita abrir o banco duas vezes.
const g = globalThis as { __banco?: Promise<Banco> }

export function banco(): Promise<Banco> {
  return (g.__banco ??= process.env.DATABASE_URL
    ? abrirPostgres(process.env.DATABASE_URL)
    : abrirEmbutido('.dados/pg'))
}

export async function usarBancoDeTeste(): Promise<Banco> {
  const url = process.env.TEST_DATABASE_URL
  g.__banco = url ? abrirPostgres(url) : abrirEmbutido()
  const b = await g.__banco
  await b.exec('drop schema public cascade; create schema public')
  return b
}

export async function consultar<T = Linha>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await banco()).query<T>(sql, params)
}
