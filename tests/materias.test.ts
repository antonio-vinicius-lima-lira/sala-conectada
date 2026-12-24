import { afterAll, beforeAll, expect, test } from 'vitest'
import { abrirSessao, buscarSessao, criarEscola, criarUsuario, type Sessao } from '../lib/contas.ts'
import { consultar, usarBancoDeTeste, type Banco } from '../lib/db.ts'
import { criarExemplo } from '../lib/exemplo.ts'
import { MATERIAS, materiasDoCurso, nomeDoCurso } from '../lib/materias.ts'
import { migrar } from '../lib/migrar.ts'
import { assumirMateria, boletim, criarTurma, importarTurmas, listarSalas, listarTurmas } from '../lib/sala.ts'
import { criarTurmasExemplo, TURMAS } from '../lib/turmas-exemplo.ts'

let b: Banco, gestor: Sessao, adm: Sessao, prof: Sessao, outro: Sessao
const como = async (id: string) => (await buscarSessao(await abrirSessao(id)))!
const porLogin = async (l: string) => como((await consultar<{ id: string }>('select id from usuarios where login = $1', [l]))[0].id)

beforeAll(async () => {
  b = await usarBancoDeTeste(); await migrar(b); await criarExemplo()
  gestor = await porLogin('gestor@exemplo.br'); adm = await porLogin('administrativo@exemplo.br'); prof = await porLogin('professora@exemplo.br')
  outro = await como((await criarUsuario(adm, { nome: 'Outro', email: 'outro@t.br', senha: 'senha-forte', papel: 'professor' })).id)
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
  const admFora = await como((await criarUsuario(fora, { nome: 'A', email: 'af@t.br', senha: 'senha-forte', papel: 'secretaria' })).id)
  const [sala] = await listarSalas(outro)
  expect(await listarSalas(fora)).toEqual([])
  await expect(assumirMateria(admFora, { turma: sala.nome, disciplina: 'Arte' })).rejects.toMatchObject({ status: 404 })
})

test('a lista não repete matéria e contém as das turmas de exemplo', () => {
  const todas = MATERIAS.flatMap((g) => g.itens)
  expect(new Set(todas).size).toBe(todas.length)
  for (const d of TURMAS.flatMap((t) => t.disciplinas)) expect(todas).toContain(d)
})

test('cada curso mostra só as próprias matérias e as que toda turma tem', () => {
  const de = (c: string) => materiasDoCurso(c).flatMap((g) => g.itens)
  expect(de('Informática')).toEqual(expect.arrayContaining(['Banco de Dados', 'Matemática', 'Robótica Educacional']))
  expect(de('Informática')).not.toEqual(expect.arrayContaining(['Zootecnia']))
  expect(de('Agropecuária')).not.toEqual(expect.arrayContaining(['Banco de Dados']))
  expect(de('')).not.toEqual(expect.arrayContaining(['Marketing']))
  for (const t of TURMAS) for (const d of t.disciplinas) expect(de(t.nome.split(' ')[1])).toContain(d)
})

test('entende o nome do curso como vem na planilha', () => {
  expect(['TÉCNICO EM INFORMÁTICA', 'tecnico em  administracao', 'Agropecuária', 'TÉCNICO EM ENFERMAGEM', ''].map(nomeDoCurso))
    .toEqual(['Informática', 'Administração', 'Agropecuária', 'Enfermagem', ''])
})

test('as turmas de exemplo têm curso, e a matéria nova segue o da turma', async () => {
  const salas = await listarSalas(gestor)
  expect(salas.find((s) => s.nome === '103 Agropecuária')?.curso).toBe('Agropecuária')
  expect(salas.every((s) => s.curso)).toBe(true)
  const { id } = await criarTurma(adm, { turma: '103 Agropecuária', curso: 'Informática', disciplina: 'Topografia', ano: salas[0].ano, professor: prof.usuarioId })
  expect(await boletim(prof, id)).toHaveLength(39)
  expect((await listarSalas(gestor)).find((s) => s.nome === '103 Agropecuária')).toMatchObject({ curso: 'Agropecuária', disciplinas: ['Robótica Educacional', 'Topografia'] })
})

test('importar de novo completa o curso que faltava', async () => {
  const [{ ano }] = await listarSalas(gestor)
  const planilha = (curso?: string) => importarTurmas(adm, { ano, professor: prof.usuarioId, turmas: [{ nome: '900', curso, disciplinas: ['Arte'], alunos: ['Pessoa Inventada'] }] })
  await planilha()
  expect((await listarSalas(gestor)).find((s) => s.nome === '900')?.curso).toBe('')
  await planilha('TÉCNICO EM INFORMÁTICA')
  expect((await listarSalas(gestor)).find((s) => s.nome === '900')?.curso).toBe('Informática')
})

test('matéria de quem não é mais professor passa para o próximo, com os alunos', async () => {
  const turma = '102 Administração'
  const { id } = await assumirMateria(outro, { turma, disciplina: 'Marketing' })
  await consultar('update usuarios set ativo = false where id = $1', [outro.usuarioId])
  expect((await listarSalas(prof)).find((s) => s.nome === turma)?.disciplinas).not.toContain('Marketing')
  expect((await assumirMateria(prof, { turma, disciplina: 'Marketing' })).id).toBe(id)
  expect(await boletim(prof, id)).toHaveLength(39)
})
