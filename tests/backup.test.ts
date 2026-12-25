import { readSheet } from 'read-excel-file/node'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { ABAS, reunirDados } from '../lib/backup.ts'
import { abrirSessao, buscarSessao, criarEscola, type Sessao } from '../lib/contas.ts'
import { consultar, usarBancoDeTeste, type Banco } from '../lib/db.ts'
import { gerarExcel, type Aba } from '../lib/excel.ts'
import { criarExemplo } from '../lib/exemplo.ts'
import { migrar } from '../lib/migrar.ts'

let b: Banco, cheia: Sessao, vazia: Sessao, abas: Aba[]
const como = async (id: string) => (await buscarSessao(await abrirSessao(id)))!
beforeAll(async () => {
  b = await usarBancoDeTeste(); await migrar(b); await criarExemplo()
  cheia = await como((await consultar<{ id: string }>("select id from usuarios where login = 'gestor@exemplo.br'"))[0].id)
  vazia = await como((await criarEscola({ escola: 'Outra', nome: 'Gil Inventado', email: 'g@t.br', senha: 'cajueiro-na-praia' })).usuarioId)
  abas = await reunirDados(cheia)
}, 60000)
afterAll(() => b.fechar())

test('todas as abas vêm preenchidas e com uma célula para cada coluna', () => {
  expect(abas.map((a) => a.nome)).toEqual(['Resumo', ...ABAS])
  for (const a of abas) {
    expect(a.linhas.length, a.nome).toBeGreaterThan(0)
    for (const l of a.linhas) expect(l, a.nome).toHaveLength(a.colunas.length)
  }
})

test('uma escola não leva dados da outra', async () => {
  const outra = await reunirDados(vazia)
  expect(outra.slice(1).filter((a) => a.linhas.length).map((a) => [a.nome, a.linhas.length])).toEqual([['Equipe', 1]])
  expect(JSON.stringify(abas)).not.toContain('Gil Inventado')
})

test('nenhuma senha sai no arquivo', async () => {
  const tudo = JSON.stringify(abas)
  for (const { senha_hash } of await consultar('select senha_hash from usuarios where senha_hash is not null')) expect(tudo).not.toContain(senha_hash)
  expect(gerarExcel(abas).subarray(0, 4).toString('latin1')).toBe('PK\x03\x04')
})

test('o Excel abre com textos difíceis, datas e números no lugar', async () => {
  const texto = '=SOMA(1;2) & <b>"Ação" 😀\nlinha 2\u0001'
  const arquivo = gerarExcel([{ nome: 'Um', colunas: ['a'], linhas: [] }, { nome: 'Dois', colunas: ['Texto', 'Dia', 'Hora', 'Nota', 'Sim', 'Nada', 'Longo'],
    linhas: [[texto, '2026-12-24', new Date('2026-12-24T15:30:00Z'), 8.5, true, null, 'x'.repeat(40000)]] }])
  const linhas = await readSheet(arquivo, 'Dois')
  expect(linhas[1].slice(0, 6)).toEqual([texto.replace('\u0001', ''), new Date('2026-12-24T00:00:00Z'), new Date('2026-12-24T12:30:00Z'), 8.5, 'Sim', null])
  expect(linhas[1][6]).toHaveLength(32767)
})
