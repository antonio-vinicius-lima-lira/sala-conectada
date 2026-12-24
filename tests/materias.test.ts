import { afterAll, beforeAll, expect, test } from 'vitest'
import { abrirSessao, buscarSessao, criarEscola, criarUsuario, type Sessao } from '../lib/contas.ts'
import { consultar, usarBancoDeTeste, type Banco } from '../lib/db.ts'
import { criarExemplo } from '../lib/exemplo.ts'
import { MATERIAS } from '../lib/materias.ts'
import { migrar } from '../lib/migrar.ts'
import { assumirMateria, boletim, listarSalas, listarTurmas } from '../lib/sala.ts'
import { criarTurmasExemplo, TURMAS } from '../lib/turmas-exemplo.ts'

let b: Banco, gestor: Sessao, prof: Sessao, outro: Sessao
const como = async (id: string) => (await buscarSessao(await abrirSessao(id)))!
const porLogin = async (l: string) => como((await consultar<{ id: string }>('select id from usuarios where login = $1', [l]))[0].id)

beforeAll(async () => {
  b = await usarBancoDeTeste(); await migrar(b); await criarExemplo()
  gestor = await porLogin('gestor@exemplo.br'); prof = await porLogin('professora@exemplo.br')
  outro = await como((await criarUsuario(gestor, { nome: 'Outro', email: 'outro@t.br', senha: 'senha-forte', papel: 'professor' })).id)
})
afterAll(() => b.fechar())

test('cria as oito turmas com os alunos, uma vez só', async () => {
  expect(await criarTurmasExemplo()).toEqual({ turmas: 11, alunos: 283 })
  expect(await criarTurmasExemplo()).toBeNull()
  const todas = await listarTurmas(gestor)
  for (const t of TURMAS) for (const d of t.disciplinas) expect(todas.find((x) => x.nome === t.nome && x.disciplina === d)?.alunos).toBe(t.alunos)
})

test('o professor adiciona uma matéria e recebe os alunos da turma', async () => {
  const sala = (await listarSalas(outro)).find((x) => x.nome === '101 Informática')!
  const { id } = await assumirMateria(outro, { turma: sala.nome, disciplina: 'Banco de Dados' })
  expect(await boletim(outro, id)).toHaveLength(40)
  expect((await listarTurmas(outro)).map((t) => t.id)).toEqual([id])
  await expect(boletim(prof, id)).rejects.toMatchObject({ status: 404 })
  expect((await listarSalas(outro)).map((x) => x.nome)).toContain(sala.nome) // a opção escolhida continua na lista
  await expect(assumirMateria(prof, { turma: sala.nome, disciplina: 'banco de dados' })).rejects.toMatchObject({ status: 409 })
})

test('não alcança turma de outra escola', async () => {
  const fora = await como((await criarEscola({ escola: 'Fora', nome: 'F', email: 'f@t.br', senha: 'senha-forte' })).usuarioId)
  const [sala] = await listarSalas(outro)
  expect(await listarSalas(fora)).toEqual([])
  await expect(assumirMateria(fora, { turma: sala.nome, disciplina: 'Arte' })).rejects.toMatchObject({ status: 404 })
})

test('a lista não repete matéria e contém as das turmas de exemplo', () => {
  const todas = MATERIAS.flatMap((g) => g.itens)
  expect(new Set(todas).size).toBe(todas.length)
  for (const d of TURMAS.flatMap((t) => t.disciplinas)) expect(todas).toContain(d)
})
