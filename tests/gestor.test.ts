import { readdirSync, readFileSync } from 'node:fs'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { CADASTRO } from '../lib/config.ts'
import { abrirSessao, assumirCadastro, buscarSessao, criarEscola, criarUsuario, mudarAcesso, redefinirSenha, temCadastro, type Sessao } from '../lib/contas.ts'
import { usarBancoDeTeste, type Banco } from '../lib/db.ts'
import { migrar } from '../lib/migrar.ts'
import { buscarTurma, criarTurma, estudantesDaTurma, importarTurmas, registrarAula, turmasPorCurso } from '../lib/sala.ts'

let b: Banco, gestor: Sessao, adm: Sessao, prof: Sessao
const senha = 'cajueiro-na-praia'
const como = async (id: string) => (await buscarSessao(await abrirSessao(id)))!
const conta = (email: string, papel: 'professor' | 'gestor' | typeof CADASTRO = 'professor') => ({ nome: 'Pessoa', email, senha, papel })

beforeAll(async () => { b = await usarBancoDeTeste(); await migrar(b); gestor = await como((await criarEscola({ escola: 'Um', nome: 'Gil', email: 'g@t.br', senha })).usuarioId) })
afterAll(() => b.fechar())

test('o gestor só cria a primeira conta de quem cadastra', async () => {
  await expect(criarUsuario(gestor, conta('p0@t.br'))).rejects.toMatchObject({ status: 403 })
  expect(await temCadastro(gestor)).toBe(false)
  adm = await como((await criarUsuario(gestor, conta('adm@t.br', CADASTRO))).id)
  expect(await temCadastro(gestor)).toBe(true)
  await expect(criarUsuario(gestor, conta('adm2@t.br', CADASTRO))).rejects.toMatchObject({ status: 403 })
  prof = await como((await criarUsuario(adm, conta('p1@t.br'))).id)
})

test('o gestor não mexe em outras contas, mas consegue destrancar quem cadastra', async () => {
  await expect(redefinirSenha(gestor, prof.usuarioId)).rejects.toMatchObject({ status: 403 })
  await expect(mudarAcesso(gestor, prof.usuarioId, false)).rejects.toMatchObject({ status: 403 })
  await expect(redefinirSenha(gestor, adm.usuarioId)).resolves.toHaveProperty('senha')
})

test('quem cadastra ajuda o gestor com a senha, mas não o tira do sistema; professor não mexe em conta', async () => {
  await expect(mudarAcesso(adm, gestor.usuarioId, false)).rejects.toMatchObject({ status: 403 })
  await expect(redefinirSenha(adm, gestor.usuarioId)).resolves.toHaveProperty('senha')
  await expect(redefinirSenha(prof, adm.usuarioId)).rejects.toMatchObject({ status: 403 })
  await expect(criarUsuario(prof, conta('p2@t.br'))).rejects.toMatchObject({ status: 403 })
})

test('só estas rotas aceitam ação do gestor', () => {
  const liberadas = readdirSync('app/api', { recursive: true, encoding: 'utf8' }).map((a) => a.replaceAll('\\', '/'))
    .filter((a) => a.endsWith('route.ts') && readFileSync(`app/api/${a}`, 'utf8').includes('gestorPode'))
  expect(liberadas.sort()).toEqual(['sair/route.ts', 'senha/route.ts', 'usuarios/[id]/route.ts', 'usuarios/[id]/senha/route.ts', 'usuarios/assumir/route.ts', 'usuarios/route.ts'])
})

const aula = { data: '2026-03-02', conteudo: 'x', presentes: [] }

test('o administrativo também dá aula, mas só mexe nas próprias matérias; o gestor não dá aula', async () => {
  const nova = { turma: '1A', curso: 'Informática', disciplina: 'Arte', ano: 2026, professor: adm.usuarioId }
  await expect(criarTurma(adm, { ...nova, professor: gestor.usuarioId })).rejects.toMatchObject({ status: 422 })
  const { id } = await criarTurma(adm, nova)
  await expect(registrarAula(adm, id, aula)).resolves.toBeTruthy()
  const alheia = await criarTurma(adm, { ...nova, disciplina: 'Física', professor: prof.usuarioId })
  expect((await buscarTurma(adm, alheia.id)).disciplina).toBe('Física') // vê
  await expect(registrarAula(adm, alheia.id, aula)).rejects.toMatchObject({ status: 403 }) // não mexe
})

test('quem faz tudo sozinho vira administrativo e professor, uma vez só', async () => {
  const dono = await como((await criarEscola({ escola: 'Só eu', nome: 'Bia', email: 'bia@t.br', senha })).usuarioId)
  await assumirCadastro(dono)
  expect(await como(dono.usuarioId)).toMatchObject({ papel: CADASTRO })
  await expect(assumirCadastro(gestor)).rejects.toMatchObject({ status: 409 })
  await expect(assumirCadastro(prof)).rejects.toMatchObject({ status: 403 })
})

test('turmas por curso, sem repetir por matéria, e dentro só os estudantes', async () => {
  await importarTurmas(adm, { ano: 2026, professor: prof.usuarioId, turmas: [
    { nome: '100', curso: 'TÉCNICO EM INFORMÁTICA', disciplinas: ['Robótica', 'Arte'], alunos: ['Zeca Inventado', 'Ana Inventada'] },
    { nome: '103', curso: 'TÉCNICO EM AGROPECUÁRIA', disciplinas: ['Robótica'], alunos: ['Léo Inventado'] }] })
  expect((await turmasPorCurso(gestor)).map((t) => [t.curso, t.nome, t.alunos])).toEqual([['Agropecuária', '103', 1], ['Informática', '100', 2], ['Informática', '1A', 0]])
  expect((await estudantesDaTurma(prof, '100', 2026)).estudantes.map((e) => e.nome)).toEqual(['Ana Inventada', 'Zeca Inventado'])
})

test('professor não abre a lista de turma em que não dá aula', async () => {
  const outro = await como((await criarUsuario(adm, conta('p9@t.br'))).id)
  expect(await turmasPorCurso(outro)).toEqual([])
  await expect(estudantesDaTurma(outro, '100', 2026)).rejects.toMatchObject({ status: 404 })
})
