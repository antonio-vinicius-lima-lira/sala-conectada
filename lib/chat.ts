import { z } from 'zod'
import { extensao, LIMITE, LIMITE_MB, reconhecer, type Tipo } from './arquivos.ts'
import { ENSINAM } from './config.ts'
import type { Sessao } from './contas.ts'
import { banco, consultar } from './db.ts'
import { ErroHttp, naoEncontrado, proibido } from './erros.ts'

const ESPACO_ESCOLA = 200 * 1024 * 1024
export const novaMensagem = z.object({ texto: z.string().trim().max(1000).default(''), arquivo: z.string().trim().min(1).max(150).nullable().default(null) })

export interface Mensagem { id: string; texto: string; arquivo: string | null; tipo: Tipo | null; tamanho: number | null; criada_em: Date }

// Mais fechado que o resto do sistema: nem gestor nem administrativo leem. Só quem dá a aula e quem está matriculado.
const PARTICIPA = `t.escola_id = $1 and (t.professor_id = $2::uuid or exists (select 1 from matriculas m where m.turma_id = t.id and m.aluno_id = $2::uuid))`

export async function abrirChat(s: Sessao, turma: string) {
  const [t] = await consultar<{ id: string; nome: string; disciplina: string; ano: number; professor: string; escreve: boolean; alunos: number }>(
    `select t.id, t.nome, t.disciplina, t.ano, u.nome professor, t.professor_id = $2::uuid and u.papel = any($4::text[]) escreve,
            (select count(*) from matriculas m where m.turma_id = t.id) alunos
       from turmas t join usuarios u on u.id = t.professor_id where ${PARTICIPA} and t.id = $3`, [s.escolaId, s.usuarioId, turma, ENSINAM])
  if (!t) throw naoEncontrado('Turma')
  return t
}

export async function listarMensagens(s: Sessao, turma: string) {
  await abrirChat(s, turma)
  return consultar<Mensagem>(
    `select id, texto, arquivo, tipo, tamanho, criada_em from mensagens
      where turma_id = $1 and (expira_em is null or expira_em > now()) order by criada_em desc limit 200`, [turma])
}

export async function enviarMensagem(s: Sessao, turma: string, d: z.infer<typeof novaMensagem>, dados: Uint8Array | null) {
  if (!(await abrirChat(s, turma)).escreve) throw proibido()
  const anexo = d.arquivo !== null
  if (!anexo && !d.texto) throw new ErroHttp(422, 'Escreva uma mensagem ou escolha um arquivo')
  let tipo: Tipo | null = null
  if (anexo) {
    if (!dados?.length) throw new ErroHttp(422, 'O arquivo está vazio')
    if (dados.length > LIMITE) throw new ErroHttp(413, `O arquivo passa de ${LIMITE_MB} MB`)
    tipo = reconhecer(d.arquivo!, dados)
    if (!tipo) throw new ErroHttp(422, ['doc', 'xls'].includes(extensao(d.arquivo!)) ? 'Formato antigo. No Word ou no Excel, salve como .docx ou .xlsx.' : 'Envie um arquivo PDF, Word (.docx) ou Excel (.xlsx)')
  }
  return (await banco()).tx(async (c) => {
    await c.query('delete from mensagens where expira_em < now()')
    if (anexo) {
      await c.query('select 1 from escolas where id = $1 for update', [s.escolaId])
      const [{ usado }] = await c.query<{ usado: number }>('select coalesce(sum(tamanho), 0) usado from mensagens where escola_id = $1', [s.escolaId])
      if (usado + dados!.length > ESPACO_ESCOLA) throw new ErroHttp(402, 'O espaço para arquivos da escola acabou. Apague mensagens antigas.')
    }
    const [m] = await c.query<{ id: string }>(
      `insert into mensagens (escola_id, turma_id, autor_id, texto, arquivo, tipo, tamanho, expira_em)
       values ($1, $2, $3, $4, $5, $6, $7, case when $8::boolean then now() + interval '1 day' end) returning id`,
      [s.escolaId, turma, s.usuarioId, d.texto, d.arquivo, tipo, anexo ? dados!.length : null, process.env.DEMO === '1'])
    if (anexo) await c.query('insert into anexos values ($1, $2)', [m.id, dados])
    return m
  })
}

export async function baixarAnexo(s: Sessao, mensagem: string) {
  const [a] = await consultar<{ arquivo: string; tipo: Tipo; dados: Uint8Array }>(
    `select m.arquivo, m.tipo, a.dados from mensagens m join anexos a on a.mensagem_id = m.id join turmas t on t.id = m.turma_id
      where ${PARTICIPA} and m.id = $3 and (m.expira_em is null or m.expira_em > now())`, [s.escolaId, s.usuarioId, mensagem])
  if (!a) throw naoEncontrado('Arquivo')
  return a
}

export async function apagarMensagem(s: Sessao, mensagem: string) {
  const [m] = await consultar(
    `delete from mensagens m using turmas t where t.id = m.turma_id and t.escola_id = $1 and t.professor_id = $2 and m.id = $3 returning m.id`, [s.escolaId, s.usuarioId, mensagem])
  if (!m) throw naoEncontrado('Mensagem')
}
