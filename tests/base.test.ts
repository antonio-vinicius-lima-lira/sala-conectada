import { afterAll, beforeAll, expect, test } from 'vitest'
import { app } from '../lib/config.ts'
import { abrirSessao, buscarSessao, criarEscola, criarUsuario, entrar, listarUsuarios, mudarAcesso, novaEscola } from '../lib/contas.ts'
import { consultar, usarBancoDeTeste, type Banco } from '../lib/db.ts'
import { migrar } from '../lib/migrar.ts'

let b: Banco
beforeAll(async () => { b = await usarBancoDeTeste(); await migrar(b) })
afterAll(() => b.fechar())

const escola = (email: string) => criarEscola({ escola: 'Escola', nome: 'Gestor', email, senha: 'senha-forte' })
const sessaoDe = async (id: string) => (await buscarSessao(await abrirSessao(id)))!

test('migrar duas vezes não repete nada', async () => {
  expect(await migrar(b)).toEqual([])
})

test('entra com a senha certa e guarda só o hash do token', async () => {
  await escola('a@teste.br')
  const token = await entrar({ login: 'a@teste.br', senha: 'senha-forte' })
  expect((await buscarSessao(token))?.papel).toBe('gestor')
  expect(await consultar('select 1 from sessoes where token_hash = $1', [token])).toHaveLength(0)
})

test('bloqueia depois de 5 senhas erradas', async () => {
  await escola('b@teste.br')
  for (let i = 0; i < 5; i++) await expect(entrar({ login: 'b@teste.br', senha: 'errada' })).rejects.toMatchObject({ status: 401 })
  await expect(entrar({ login: 'b@teste.br', senha: 'senha-forte' })).rejects.toMatchObject({ status: 429 })
})

test('uma escola não vê nem altera usuários da outra', async () => {
  const s1 = await sessaoDe((await escola('c@teste.br')).usuarioId)
  const s2 = await sessaoDe((await escola('d@teste.br')).usuarioId)
  const u = await criarUsuario(s1, { nome: 'Pessoa', email: 'p@teste.br', senha: 'senha-forte', papel: app.papeis[1] })
  expect((await listarUsuarios(s2)).map((x) => x.id)).not.toContain(u.id)
  await expect(mudarAcesso(s2, u.id, false)).rejects.toMatchObject({ status: 404 })
})

test('bloquear o acesso derruba a sessão aberta', async () => {
  const s = await sessaoDe((await escola('e@teste.br')).usuarioId)
  const u = await criarUsuario(s, { nome: 'Pessoa', email: 'q@teste.br', senha: 'senha-forte', papel: app.papeis[1] })
  const token = await abrirSessao(u.id)
  await mudarAcesso(s, u.id, false)
  expect(await buscarSessao(token)).toBeNull()
})

test('recusa e-mail inválido e senha curta no cadastro', async () => {
  expect(novaEscola.safeParse({ escola: 'E', nome: 'N', email: 'x', senha: 'senha-forte' }).success).toBe(false)
  await expect(criarEscola({ escola: 'E', nome: 'N', email: 'x@y.br', senha: 'curta' })).rejects.toMatchObject({ status: 422 })
})
