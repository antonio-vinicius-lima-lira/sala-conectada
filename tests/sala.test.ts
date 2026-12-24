import { afterAll, beforeAll, expect, test } from 'vitest'
import { abrirSessao, buscarSessao, criarEscola, criarUsuario, entrar, gerarAcessos, redefinirSenha, sugerirLogin, trocarSenha, type Sessao } from '../lib/contas.ts'
import { consultar, usarBancoDeTeste, type Banco } from '../lib/db.ts'
import { migrar } from '../lib/migrar.ts'
import { boletim, desempenho, fichaDoAluno, buscarAtividade, importarTurmas, listarTurmas, corrigir, criarAtividade, criarTurma, entregar, listarAulas, listarEntregas, matricular, registrarAula } from '../lib/sala.ts'

let b: Banco, gestor: Sessao, adm: Sessao, prof: Sessao, outroProf: Sessao, ana: Sessao, bia: Sessao, turma: string, estranho: Sessao, profFora: Sessao
const como = async (id: string) => (await buscarSessao(await abrirSessao(id)))!
const dia = async (n: number) => (await consultar<{ d: string }>('select hoje() + $1::int d', [n]))[0].d
const nova = async (prazo = 1) => (await criarAtividade(prof, turma, { titulo: 'A', descricao: 'B', prazo: await dia(prazo), valor: 10 })).id

beforeAll(async () => {
  b = await usarBancoDeTeste(); await migrar(b)
  const senha = 'senha-forte'
  gestor = await como((await criarEscola({ escola: 'Um', nome: 'G', email: 'g@t.br', senha })).usuarioId)
  estranho = await como((await criarEscola({ escola: 'Dois', nome: 'H', email: 'h@t.br', senha })).usuarioId)
  adm = await como((await criarUsuario(gestor, { nome: 'adm', email: 'adm@t.br', senha, papel: 'secretaria' })).id)
  estranho = await como((await criarUsuario(estranho, { nome: 'adm2', email: 'adm2@t.br', senha, papel: 'secretaria' })).id)
  profFora = await como((await criarUsuario(estranho, { nome: 'fora', email: 'fora@t.br', senha, papel: 'professor' })).id)
  const criar = async (nome: string, papel: 'professor' | 'aluno') => como((await criarUsuario(adm, { nome, email: `${nome}@t.br`, senha, papel })).id)
  prof = await criar('prof', 'professor'); outroProf = await criar('outro', 'professor'); ana = await criar('ana', 'aluno'); bia = await criar('bia', 'aluno')
  turma = (await criarTurma(adm, { turma: '1A', disciplina: 'Robótica', ano: 2026, professor: prof.usuarioId })).id
  await matricular(adm, turma, ana.usuarioId); await matricular(adm, turma, bia.usuarioId)
})
afterAll(() => b.fechar())

test('só enxerga a turma quem é da escola e participa dela', async () => {
  await expect(boletim(estranho, turma)).rejects.toMatchObject({ status: 404 })
  await expect(boletim(outroProf, turma)).rejects.toMatchObject({ status: 404 })
  await expect(boletim(prof, turma)).resolves.toHaveLength(2)
})

test('o próprio banco recusa misturar escolas', async () => {
  await expect(consultar('insert into matriculas values ($1, $2, $3)', [gestor.escolaId, turma, estranho.usuarioId])).rejects.toMatchObject({ code: '23503' })
})

test('o aluno só recebe a própria nota e a própria entrega', async () => {
  const id = await nova()
  await entregar(bia, id, { resposta: 'da bia' })
  expect((await boletim(ana, turma)).map((l) => l.nome)).toEqual(['ana'])
  expect((await listarEntregas(ana, id)).map((l) => l.aluno)).toEqual(['ana'])
})

test('reenvia antes da correção, não depois', async () => {
  const id = await nova()
  await entregar(ana, id, { resposta: '1' }); await entregar(ana, id, { resposta: '2' })
  expect((await listarEntregas(ana, id))[0].resposta).toBe('2')
  await expect(corrigir(prof, id, { aluno: ana.usuarioId, nota: 11, devolutiva: '' })).rejects.toMatchObject({ status: 422 })
  await corrigir(prof, id, { aluno: ana.usuarioId, nota: 8, devolutiva: '' })
  await expect(entregar(ana, id, { resposta: '3' })).rejects.toMatchObject({ status: 409 })
})

test('não aceita entrega fora do prazo', async () => {
  const id = await nova(-1)
  expect((await buscarAtividade(ana, id)).vencida).toBe(true)
  await expect(entregar(ana, id, { resposta: 'tarde' })).rejects.toMatchObject({ status: 422 })
})

test('refazer a chamada corrige a do mesmo dia e recalcula a frequência', async () => {
  const data = await dia(-1)
  await registrarAula(prof, turma, { data, conteudo: 'x', presentes: [] })
  await registrarAula(prof, turma, { data, conteudo: 'y', presentes: [ana.usuarioId] })
  expect(await listarAulas(prof, turma)).toMatchObject([{ conteudo: 'y', presentes: 1, total: 2 }])
  expect((await boletim(prof, turma)).map((l) => l.frequencia)).toEqual([100, 0])
  await expect(registrarAula(prof, turma, { data: await dia(1), conteudo: 'z', presentes: [] })).rejects.toMatchObject({ status: 422 })
})

test('média conta nota dada e atividade vencida sem entrega', async () => {
  // Ana: 8 de 10 na corrigida e zero na vencida. Bia: só a vencida.
  expect((await boletim(prof, turma)).map((l) => l.media)).toEqual([4, 0])
})

const lista = () => ({ ano: 2026, professor: profFora.usuarioId, turmas: [
  { nome: '101', disciplinas: ['Robótica', 'Algoritmos'], alunos: ['JOÃO  DA SILVA', 'Maria Luz'] }, { nome: '102', disciplinas: ['Robótica'], alunos: ['Zé Reis'] }] })

test('importa a planilha e repetir não duplica', async () => {
  expect(await importarTurmas(estranho, lista())).toEqual({ turmas: 3, alunos: 3 })
  const l = lista(); l.turmas[0].alunos = ['João da Silva', 'Maria Luz', 'Novo Aluno']
  expect(await importarTurmas(estranho, l)).toEqual({ turmas: 0, alunos: 1 })
  expect((await listarTurmas(estranho)).map((t) => t.alunos)).toEqual([3, 3, 1])
})

test('nome repetido cancela a importação inteira', async () => {
  const l = lista(); l.turmas.push({ nome: '999', disciplinas: ['X'], alunos: ['ZÉ REIS'] })
  await expect(importarTurmas(estranho, l)).rejects.toMatchObject({ status: 422 })
  expect((await listarTurmas(estranho)).some((t) => t.nome === '999')).toBe(false)
})

test('contas em lote: login único, senha temporária e troca obrigatória', async () => {
  const [a, b2] = await consultar(`insert into usuarios (escola_id, nome, papel) values ($1, 'Ana de Souza', 'aluno'), ($1, 'ANA SOUZA', 'aluno') returning id`, [estranho.escolaId])
  expect(await gerarAcessos(adm, [a.id])).toEqual([]) // de outra escola
  const contas = await gerarAcessos(estranho, [a.id, b2.id])
  expect(contas.map((c) => c.login).sort()).toEqual(['ana.souza', 'ana.souza2'])
  expect(await gerarAcessos(estranho, [a.id])).toEqual([]) // já tem
  const { login, senha } = contas[0]
  const s = (await buscarSessao(await entrar({ login, senha })))!
  expect(s.trocarSenha).toBe(true)
  await expect(trocarSenha(s, { atual: 'errada', nova: 'girassol-azul' })).rejects.toMatchObject({ status: 422 })
  expect((await buscarSessao(await trocarSenha(s, { atual: senha, nova: 'girassol-azul' })))?.trocarSenha).toBe(false)
  await expect(entrar({ login, senha })).rejects.toMatchObject({ status: 401 })
  await expect(redefinirSenha(adm, s.usuarioId)).rejects.toMatchObject({ status: 404 })
  expect(sugerirLogin('JOÃO D’ÁVILA dos Santos')).toBe('joao.santos')
})

test('cada perfil vê só o que pode', async () => {
  expect(new Set((await desempenho(ana, {})).map((d) => d.id))).toEqual(new Set([ana.usuarioId]))
  await expect(fichaDoAluno(ana, bia.usuarioId)).rejects.toMatchObject({ status: 404 })
  await expect(fichaDoAluno(outroProf, ana.usuarioId)).rejects.toMatchObject({ status: 404 })
  await expect(fichaDoAluno(estranho, ana.usuarioId)).rejects.toMatchObject({ status: 404 })
  for (const s of [ana, prof, adm]) expect((await fichaDoAluno(s, ana.usuarioId)).disciplinas).toHaveLength(1)
  expect((await fichaDoAluno(adm, bia.usuarioId)).faltas).toHaveLength(1)
  await expect(registrarAula(adm, turma, { data: await dia(-1), conteudo: 'x', presentes: [] })).rejects.toMatchObject({ status: 403 })
})

test('gestor e administrativo veem as turmas, mas a chamada é de quem dá a aula', async () => {
  const aula = { data: await dia(-1), conteudo: 'x', presentes: [] }
  for (const s of [gestor, adm]) await expect(registrarAula(s, turma, aula)).rejects.toMatchObject({ status: 403 })
  const [propria] = await listarTurmas(estranho)
  await expect(registrarAula(profFora, propria.id, aula)).resolves.toBeTruthy()
})

test('o plano grátis para em 20 turmas, mesmo com pedidos simultâneos', async () => {
  const vagas = 20 - (await consultar<{ n: number }>('select count(*) n from turmas where escola_id = $1', [gestor.escolaId]))[0].n
  const r = await Promise.allSettled(Array.from({ length: 24 }, (_, i) =>
    criarTurma(adm, { turma: `T${i}`, disciplina: 'X', ano: 2026, professor: prof.usuarioId })))
  expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(vagas)
})
