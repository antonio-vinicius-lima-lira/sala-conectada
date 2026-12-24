import { readdirSync, readFileSync } from 'node:fs'
import type { Banco } from './db.ts'

export async function migrar(b: Banco): Promise<string[]> {
  await b.exec('create table if not exists _migracoes (arquivo text primary key, em timestamptz not null default now())')
  const feitas = new Set((await b.query<{ arquivo: string }>('select arquivo from _migracoes')).map((l) => l.arquivo))
  const novas = readdirSync('db').filter((a) => a.endsWith('.sql') && !feitas.has(a)).sort()
  for (const arquivo of novas) {
    await b.tx(async (c) => {
      await c.exec(readFileSync(`db/${arquivo}`, 'utf8'))
      await c.query('insert into _migracoes (arquivo) values ($1)', [arquivo])
    })
  }
  return novas
}
