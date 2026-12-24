// Cria ou atualiza as tabelas. Com o banco embutido, ou com --exemplo, também cria os dados fictícios.
import { existsSync } from 'node:fs'
if (existsSync('.env.local')) process.loadEnvFile('.env.local')

if (process.env.VERCEL && !process.env.DATABASE_URL) throw new Error('Cadastre a variável DATABASE_URL na Vercel antes de publicar.')

const { banco } = await import('../lib/db.ts')
const { migrar } = await import('../lib/migrar.ts')
const { criarExemplo } = await import('../lib/exemplo.ts')

const b = await banco()
const novas = await migrar(b)
console.log(novas.length ? `Migrações aplicadas: ${novas.join(', ')}` : 'Banco já atualizado')
const [{ n }] = await b.query<{ n: number }>('select count(*) n from escolas')
if (n === 0 && (!process.env.DATABASE_URL || process.argv.includes('--exemplo'))) {
  await criarExemplo()
  console.log('Dados fictícios criados')
}
await b.fechar()
