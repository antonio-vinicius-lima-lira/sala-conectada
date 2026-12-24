import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { abrirSessao, buscarSessao, criarEscola, criarUsuario, mudarAcesso, type Sessao } from '../lib/contas.ts'
import { consultar, usarBancoDeTeste, type Banco } from '../lib/db.ts'
import { apagarAtividade, apagarAula, apagarMateria, apagarTurma, conteudo, editarAluno, editarAtividade, editarMateria, editarTurma, estudantesDeFora, incluirEstudante, tirarEstudante } from '../lib/editar.ts'
import { criarExemplo } from '../lib/exemplo.ts'
import { migrar } from '../lib/migrar.ts'
import { aCorrigir, assumirMateria, boletim, buscarTurma, corrigir, criarAtividade, entregar, estudantesDaTurma, fichaDoAluno, importarTurmas, listarAtividades, listarAulas, registrarAula, turmasPorCurso } from '../lib/sala.ts'

let b: Banco, adm: Sessao, prof: Sessao, outro: Sessao, fora: Sessao, ana: Sessao, leo: Sessao, rob: string, arte: string, k = 0
const senha = 'cajueiro-na-praia'
const como = async (id: string) => (await buscarSessao(await abrirSessao(id)))!
const dia = async (n: number) => (await consultar<{ d: string }>('select hoje() + $1::int d', [n]))[0].d
const T = { turma: '100', ano: 2026 }

beforeAll(async () => { b = await usarBancoDeTeste(); await migrar(b) })
afterAll(() => b.fechar())
beforeEach(async () => {
  k++
  const dono = async (n: string) => {
    const g = await como((await criarEscola({ escola: n, nome: 'G', email: `g${n}${k}@t.br`, senha })).usuarioId)
    return como((await criarUsuario(g, { nome: 'Adm', email: `a${n}${k}@t.br`, senha, papel: 'secretaria' })).id)
  }
  adm = await dono('um'); fora = await dono('dois')
  const novo = async (nome: string) => como((await criarUsuario(adm, { nome, email: `${nome}${k}@t.br`, senha, papel: 'professor' })).id)
  prof = await novo('prof'); outro = await novo('outro')
  await importarTurmas(adm, { ano: 2026, professor: prof.usuarioId, turmas: [
    { nome: '100', curso: 'Informática', disciplinas: ['Robótica', 'Arte'], alunos: ['Ana Inventada', 'Léo Inventado'] },
    { nome: '103', curso: 'Agropecuária', disciplinas: ['Solos'], alunos: ['Zeca Inventado'] }] })
  const ids = await consultar<{ id: string; disciplina: string }>('select id, disciplina from turmas where escola_id = $1', [adm.escolaId])
  rob = ids.find((t) => t.disciplina === 'Robótica')!.id; arte = ids.find((t) => t.disciplina === 'Arte')!.id
  const [a, l] = (await estudantesDaTurma(adm, '100', 2026)).estudantes
  ana = await como(a.id); leo = await como(l.id)
})
const atividade = async () => (await criarAtividade(prof, rob, { titulo: 'LED', descricao: 'x', prazo: await dia(2), valor: 10 })).id

test('editar a turma muda todas as matérias e não junta com outra que já existe', async () => {
  await editarTurma(adm, { ...T, nome: '100 A', curso: 'técnico em administração', novoAno: 2027 })
  expect(await turmasPorCurso(adm)).toContainEqual({ nome: '100 A', ano: 2027, curso: 'Administração', alunos: 2 })
  await expect(editarTurma(adm, { turma: '100 A', ano: 2027, nome: '103', curso: '', novoAno: 2026 })).rejects.toMatchObject({ status: 409 })
})

test('apagar a turma leva aulas e notas, mas não os estudantes nem as outras turmas', async () => {
  const id = await atividade(); await entregar(ana, id, { resposta: 'r' }); await registrarAula(prof, rob, { data: await dia(0), conteudo: 'c', presentes: [] })
  expect(await conteudo(adm, T)).toEqual({ materias: 2, aulas: 1, atividades: 1, entregas: 1, mensagens: 0 })
  await apagarTurma(adm, T)
  expect((await turmasPorCurso(adm)).map((t) => t.nome)).toEqual(['103'])
  expect((await estudantesDeFora(adm, { turma: '103', ano: 2026 })).map((e) => e.nome)).toEqual(['Ana Inventada', 'Léo Inventado'])
})

test('tirar da turma esconde, e voltar traz as notas de novo', async () => {
  const id = await atividade(); await entregar(ana, id, { resposta: 'r' })
  await tirarEstudante(adm, { ...T, aluno: ana.usuarioId })
  await expect(buscarTurma(ana, rob)).rejects.toMatchObject({ status: 404 })
  expect(await aCorrigir(prof)).toEqual([])
  expect((await listarAtividades(prof, rob))[0]).toMatchObject({ entregas: 0 })
  await expect(tirarEstudante(adm, { ...T, aluno: ana.usuarioId })).rejects.toMatchObject({ status: 404 })
  await incluirEstudante(adm, { ...T, aluno: ana.usuarioId })
  await corrigir(prof, id, { aluno: ana.usuarioId, nota: 9, devolutiva: '' })
  expect((await fichaDoAluno(ana, ana.usuarioId)).disciplinas.map((d) => [d.disciplina, d.media])).toEqual([['Arte', null], ['Robótica', 9]])
})

test('editar a matéria troca nome e professor, sem repetir na turma', async () => {
  await editarMateria(adm, rob, { disciplina: 'Automação', professor: outro.usuarioId })
  expect(await buscarTurma(outro, rob)).toMatchObject({ disciplina: 'Automação' })
  await expect(buscarTurma(prof, rob)).rejects.toMatchObject({ status: 404 })
  await expect(editarMateria(adm, rob, { disciplina: 'ARTE', professor: outro.usuarioId })).rejects.toMatchObject({ status: 409 })
  await expect(editarMateria(adm, rob, { disciplina: 'X', professor: ana.usuarioId })).rejects.toMatchObject({ status: 422 })
  await mudarAcesso(adm, outro.usuarioId, false) // o nome ainda pode ser corrigido
  await editarMateria(adm, rob, { disciplina: 'Robótica', professor: outro.usuarioId })
})

test('o professor só desfaz a própria matéria enquanto está vazia', async () => {
  await expect(apagarMateria(prof, (await assumirMateria(outro, { turma: '100', disciplina: 'Física' })).id)).rejects.toMatchObject({ status: 404 })
  await apagarMateria(prof, arte)
  await atividade()
  await expect(apagarMateria(prof, rob)).rejects.toMatchObject({ status: 403 })
  await apagarMateria(adm, rob)
  await expect(buscarTurma(adm, rob)).rejects.toMatchObject({ status: 404 })
})

test('atividade: só quem dá a aula edita, e o valor não fica abaixo de nota já dada', async () => {
  const id = await atividade(); await entregar(leo, id, { resposta: 'r' }); await corrigir(prof, id, { aluno: leo.usuarioId, nota: 8, devolutiva: '' })
  const novo = { titulo: 'Novo', descricao: 'y', prazo: await dia(4), valor: 9 }
  await expect(editarAtividade(adm, id, novo)).rejects.toMatchObject({ status: 403 })
  await expect(editarAtividade(prof, id, { ...novo, valor: 5 })).rejects.toMatchObject({ status: 422 })
  await editarAtividade(prof, id, novo)
  expect((await listarAtividades(prof, rob))[0]).toMatchObject({ titulo: 'Novo', valor: 9 })
  await expect(apagarAtividade(adm, id)).rejects.toMatchObject({ status: 403 })
  await apagarAtividade(prof, id)
  expect((await boletim(prof, rob)).every((l) => l.media === null)).toBe(true)
})

test('apagar a aula com data errada tira as faltas daquele dia', async () => {
  const { id } = await registrarAula(prof, rob, { data: await dia(-1), conteudo: 'c', presentes: [] })
  await expect(apagarAula(adm, id)).rejects.toMatchObject({ status: 403 })
  await apagarAula(prof, id)
  expect(await listarAulas(prof, rob)).toEqual([])
  expect((await boletim(prof, rob))[0].faltas).toBe(0)
})

test('nome do estudante: corrige, mas não deixa dois iguais nem mexe em professor', async () => {
  await editarAluno(adm, ana.usuarioId, { nome: 'Ana Clara Inventada' })
  await expect(editarAluno(adm, leo.usuarioId, { nome: 'ana clara inventada' })).rejects.toMatchObject({ status: 409 })
  await expect(editarAluno(adm, prof.usuarioId, { nome: 'X' })).rejects.toMatchObject({ status: 404 })
})

test('outra escola não alcança nada', async () => {
  const id = await atividade(); const aula = await registrarAula(prof, rob, { data: await dia(0), conteudo: 'c', presentes: [] })
  for (const p of [() => editarTurma(fora, { ...T, nome: 'x', curso: '', novoAno: 2026 }), () => apagarTurma(fora, T), () => tirarEstudante(fora, { ...T, aluno: ana.usuarioId }),
    () => editarMateria(fora, rob, { disciplina: 'x', professor: fora.usuarioId }), () => apagarMateria(fora, rob), () => apagarAtividade(fora, id), () => apagarAula(fora, aula.id), () => editarAluno(fora, ana.usuarioId, { nome: 'x' })])
    await expect(p()).rejects.toMatchObject({ status: 404 })
  await expect(incluirEstudante(fora, { ...T, aluno: ana.usuarioId })).rejects.toMatchObject({ status: 422 })
  expect(await conteudo(fora, { id: rob })).toMatchObject({ materias: 0, aulas: 0 })
})

test('na demonstração pública, a escola de exemplo não pode ser desmontada; as outras podem', async () => {
  await criarExemplo()
  const [u] = await consultar<{ id: string }>(`select id from usuarios where login = 'administrativo@exemplo.br'`)
  const demo = await como(u.id)
  process.env.DEMO = '1'
  try {
    const nova = await como((await criarUsuario(demo, { nome: 'v', email: 'visitante@t.br', senha, papel: 'secretaria' })).id) // conta criada por visitante também não
    for (const s of [demo, nova]) await expect(apagarTurma(s, { turma: '1º ano A', ano: Number((await dia(0)).slice(0, 4)) })).rejects.toMatchObject({ status: 403 })
    await apagarTurma(adm, T)
  } finally { delete process.env.DEMO }
})
