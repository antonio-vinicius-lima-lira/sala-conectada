import { afterAll, beforeAll, expect, test } from 'vitest'
import { LIMITE, reconhecer } from '../lib/arquivos.ts'
import { apagarMensagem, baixarAnexo, enviarMensagem, listarMensagens } from '../lib/chat.ts'
import { abrirSessao, buscarSessao, criarEscola, criarUsuario, type Sessao } from '../lib/contas.ts'
import { consultar, usarBancoDeTeste, type Banco } from '../lib/db.ts'
import { migrar } from '../lib/migrar.ts'
import { criarTurma, matricular } from '../lib/sala.ts'

let b: Banco, gestor: Sessao, adm: Sessao, prof: Sessao, outroProf: Sessao, sec: Sessao, dentro: Sessao, fora: Sessao, estranho: Sessao, turma: string
const senha = 'senha-forte'
const como = async (id: string) => (await buscarSessao(await abrirSessao(id)))!
const pdf = new TextEncoder().encode('%PDF-1.4\nconteudo')
const zip = (dentro: string) => new Uint8Array([0x50, 0x4b, 3, 4, ...new TextEncoder().encode(dentro)])
const enviar = (s = prof, arquivo: string | null = 'Lista 1.pdf', dados: Uint8Array | null = pdf, texto = 'Lista') => enviarMensagem(s, turma, { texto, arquivo }, dados)

beforeAll(async () => {
  b = await usarBancoDeTeste(); await migrar(b)
  gestor = await como((await criarEscola({ escola: 'Um', nome: 'G', email: 'g@t.br', senha })).usuarioId)
  estranho = await como((await criarEscola({ escola: 'Dois', nome: 'H', email: 'h@t.br', senha })).usuarioId)
  adm = await como((await criarUsuario(gestor, { nome: 'sec', email: 'sec@t.br', senha, papel: 'secretaria' })).id); sec = adm
  const criar = async (nome: string, papel: 'professor' | 'aluno') => como((await criarUsuario(adm, { nome, email: `${nome}@t.br`, senha, papel })).id)
  prof = await criar('prof', 'professor'); outroProf = await criar('outro', 'professor');
  dentro = await criar('dentro', 'aluno'); fora = await criar('fora', 'aluno')
  turma = (await criarTurma(adm, { turma: '1A', disciplina: 'Robótica', ano: 2026, professor: prof.usuarioId })).id
  await matricular(adm, turma, dentro.usuarioId)
})
afterAll(() => b.fechar())

test('o aluno da turma vê e abre o mesmo arquivo que o professor enviou', async () => {
  const { id } = await enviar()
  expect(await listarMensagens(dentro, turma)).toMatchObject([{ id, texto: 'Lista', arquivo: 'Lista 1.pdf', tipo: 'pdf', tamanho: pdf.length }])
  expect(Buffer.from((await baixarAnexo(dentro, id)).dados).equals(Buffer.from(pdf))).toBe(true)
})

test('quem não é da turma não vê nem abre: outro aluno, outro professor, administrativo, gestor e outra escola', async () => {
  const { id } = await enviar()
  for (const s of [fora, outroProf, sec, gestor, estranho]) {
    await expect(listarMensagens(s, turma)).rejects.toMatchObject({ status: 404 })
    await expect(baixarAnexo(s, id)).rejects.toMatchObject({ status: 404 })
  }
})

test('só o professor da turma escreve e apaga', async () => {
  await expect(enviar(dentro)).rejects.toMatchObject({ status: 403 })
  await expect(enviar(outroProf)).rejects.toMatchObject({ status: 404 })
  const { id } = await enviar()
  await expect(apagarMensagem(dentro, id)).rejects.toMatchObject({ status: 404 })
  await apagarMensagem(prof, id)
  await expect(baixarAnexo(dentro, id)).rejects.toMatchObject({ status: 404 })
  expect(await consultar('select 1 from anexos where mensagem_id = $1', [id])).toHaveLength(0)
})

test('sair da turma tira o acesso', async () => {
  const { id } = await enviar()
  await matricular(adm, turma, fora.usuarioId)
  await expect(baixarAnexo(fora, id)).resolves.toBeTruthy()
  await consultar('delete from matriculas where turma_id = $1 and aluno_id = $2', [turma, fora.usuarioId])
  await expect(baixarAnexo(fora, id)).rejects.toMatchObject({ status: 404 })
})

test('reconhece pelo conteúdo, não pelo nome', () => {
  expect(reconhecer('a.PDF', pdf)).toBe('pdf')
  expect(reconhecer('a.docx', zip('word/document.xml'))).toBe('docx')
  expect(reconhecer('a.xlsx', zip('xl/workbook.xml'))).toBe('xlsx')
  expect(reconhecer('a.pdf', new TextEncoder().encode('MZ programa'))).toBeNull()
  expect(reconhecer('a.docx', zip('xl/workbook.xml'))).toBeNull()
  expect(reconhecer('a.xlsx', zip('xl/workbook.xml vbaProject.bin'))).toBeNull()
  expect(reconhecer('a.html', pdf)).toBeNull()
})

test('recusa arquivo grande, vazio, antigo e mensagem sem nada', async () => {
  await expect(enviar(prof, 'a.pdf', new Uint8Array(LIMITE + 1))).rejects.toMatchObject({ status: 413 })
  await expect(enviar(prof, 'a.pdf', new Uint8Array())).rejects.toMatchObject({ status: 422 })
  await expect(enviar(prof, 'a.doc')).rejects.toThrow('Formato antigo')
  await expect(enviar(prof, null, null, '')).rejects.toMatchObject({ status: 422 })
})

test('na demonstração, a mensagem some depois de um dia', async () => {
  process.env.DEMO = '1'
  const { id } = await enviar().finally(() => { delete process.env.DEMO })
  expect((await listarMensagens(dentro, turma)).map((m) => m.id)).toContain(id)
  await consultar(`update mensagens set expira_em = now() - interval '1 minute' where id = $1`, [id])
  expect((await listarMensagens(dentro, turma)).map((m) => m.id)).not.toContain(id)
  await expect(baixarAnexo(dentro, id)).rejects.toMatchObject({ status: 404 })
})
