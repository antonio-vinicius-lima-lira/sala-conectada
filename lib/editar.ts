// Corrigir e apagar o que já foi cadastrado. Criar e consultar ficam em sala.ts.
import { z } from 'zod'
import { CADASTRO } from './config.ts'
import { conferirEscolaAberta, texto, type Sessao } from './contas.ts'
import { banco, consultar, type Conexao } from './db.ts'
import { ErroHttp, naoEncontrado, proibido } from './erros.ts'
import { nomeDoCurso } from './materias.ts'
import { buscarAtividade, buscarTurma, conferirDocente, conferirPapel, type novaAtividade } from './sala.ts'

const ano = z.coerce.number().int().min(2000).max(2100)
export const qualTurma = z.object({ turma: texto(60), ano })
export const edicaoTurma = qualTurma.extend({ nome: texto(60), curso: z.string().trim().max(80), novoAno: ano })
export const estudanteNaTurma = qualTurma.extend({ aluno: z.uuid() })
export const edicaoMateria = z.object({ disciplina: texto(80), professor: z.uuid() })
export const edicaoAluno = z.object({ nome: texto().transform((n) => n.replace(/\s+/g, ' ')) })

type Turma = z.infer<typeof qualTurma>

/** Uma turma é o conjunto de matérias com o mesmo nome e ano. Trava a escola para dois cadastros não se cruzarem. */
async function materiasDaTurma(c: Conexao, s: Sessao, t: Turma) {
  await c.query('select 1 from escolas where id = $1 for update', [s.escolaId])
  const ids = (await c.query<{ id: string }>('select id from turmas where escola_id = $1 and nome = $2 and ano = $3', [s.escolaId, t.turma, t.ano])).map((l) => l.id)
  if (!ids.length) throw naoEncontrado('Turma')
  return ids
}

export async function editarTurma(s: Sessao, d: z.infer<typeof edicaoTurma>) {
  await conferirEscolaAberta(s)
  return (await banco()).tx(async (c) => {
    const ids = await materiasDaTurma(c, s, d)
    const [outra] = await c.query('select nome from turmas where escola_id = $1 and lower(nome) = lower($2) and ano = $3 and id <> all($4::uuid[]) limit 1', [s.escolaId, d.nome, d.novoAno, ids])
    if (outra) throw new ErroHttp(409, `Já existe a turma ${outra.nome} em ${d.novoAno}`) // juntar duas turmas misturaria os estudantes
    await c.query('update turmas set nome = $2, curso = $3, ano = $4 where id = any($1::uuid[])', [ids, d.nome, nomeDoCurso(d.curso), d.novoAno])
  })
}

export async function apagarTurma(s: Sessao, t: Turma) {
  await conferirEscolaAberta(s)
  return (await banco()).tx(async (c) => { await c.query('delete from turmas where id = any($1::uuid[])', [await materiasDaTurma(c, s, t)]) })
}

/** Entra em todas as matérias da turma de uma vez. */
export async function incluirEstudante(s: Sessao, d: z.infer<typeof estudanteNaTurma>) {
  await conferirPapel(s, d.aluno, 'aluno')
  return (await banco()).tx(async (c) => {
    await c.query('insert into matriculas (escola_id, turma_id, aluno_id) select $1, t, $3 from unnest($2::uuid[]) t on conflict do nothing', [s.escolaId, await materiasDaTurma(c, s, d), d.aluno])
  })
}

/** Só a matrícula sai. Notas e faltas ficam guardadas e voltam se o estudante voltar para a turma. */
export async function tirarEstudante(s: Sessao, d: z.infer<typeof estudanteNaTurma>) {
  await conferirEscolaAberta(s)
  return (await banco()).tx(async (c) => {
    const saiu = await c.query('delete from matriculas where turma_id = any($1::uuid[]) and aluno_id = $2 returning 1', [await materiasDaTurma(c, s, d), d.aluno])
    if (!saiu.length) throw naoEncontrado('Estudante')
  })
}

export const estudantesDeFora = (s: Sessao, t: Turma) => consultar<{ id: string; nome: string }>(
  `select id, nome from usuarios u where escola_id = $1 and papel = 'aluno' and ativo and not exists (
     select 1 from matriculas m join turmas t on t.id = m.turma_id where m.aluno_id = u.id and t.escola_id = $1 and t.nome = $2 and t.ano = $3) order by nome`, [s.escolaId, t.turma, t.ano])

export interface Conteudo { materias: number; aulas: number; atividades: number; entregas: number; mensagens: number }

/** O que some junto, para avisar antes de apagar. */
export async function conteudo(s: Sessao, f: { id?: string; turma?: string; ano?: number }) {
  const [n] = await consultar<Conteudo>(
    `with t as (select id from turmas where escola_id = $1 and (id = $2::uuid or (nome = $3 and ano = $4)))
     select (select count(*) from t) materias, (select count(*) from aulas where turma_id in (select id from t)) aulas,
            (select count(*) from atividades where turma_id in (select id from t)) atividades,
            (select count(*) from entregas e join atividades a on a.id = e.atividade_id where a.turma_id in (select id from t)) entregas,
            (select count(*) from mensagens where turma_id in (select id from t)) mensagens`, [s.escolaId, f.id ?? null, f.turma ?? null, f.ano ?? null])
  return n
}
export const vazia = (n: Conteudo) => !n.aulas && !n.atividades && !n.mensagens

export async function editarMateria(s: Sessao, id: string, d: z.infer<typeof edicaoMateria>) {
  await conferirEscolaAberta(s)
  const t = await buscarTurma(s, id)
  if (d.professor !== t.professorId) await conferirPapel(s, d.professor, 'professor')
  const [igual] = await consultar('select 1 from turmas where escola_id = $1 and nome = $2 and ano = $3 and lower(disciplina) = lower($4) and id <> $5', [s.escolaId, t.nome, t.ano, d.disciplina, id])
  if (igual) throw new ErroHttp(409, `${d.disciplina} já existe nessa turma`)
  await consultar('update turmas set disciplina = $2, professor_id = $3 where id = $1', [id, d.disciplina, d.professor])
}

/** O professor desfaz a matéria que adicionou por engano. Com aula ou atividade, só o administrativo apaga. */
export async function apagarMateria(s: Sessao, id: string) {
  await conferirEscolaAberta(s)
  const t = await buscarTurma(s, id)
  if (s.papel !== CADASTRO) {
    if (t.professorId !== s.usuarioId) throw proibido()
    if (!vazia(await conteudo(s, { id }))) throw new ErroHttp(403, 'A matéria já tem aula, atividade ou mensagem. Peça ao administrativo para apagar.')
  }
  await consultar('delete from turmas where id = $1', [id])
}

export async function editarAtividade(s: Sessao, id: string, d: z.infer<typeof novaAtividade>) {
  await conferirEscolaAberta(s)
  const a = await buscarAtividade(s, id)
  await conferirDocente(s, a.turmaId)
  // A condição vai junto do update: uma nota dada neste instante não passa do valor novo.
  const [ok] = await consultar(
    `update atividades set titulo = $2, descricao = $3, prazo = $4, valor = $5
      where id = $1 and not exists (select 1 from entregas where atividade_id = $1 and nota > $5) returning id`, [id, d.titulo, d.descricao, d.prazo, d.valor])
  if (!ok) throw new ErroHttp(422, 'Já existe nota maior que esse valor. Corrija a nota primeiro.')
}

export async function apagarAtividade(s: Sessao, id: string) {
  await conferirEscolaAberta(s)
  await conferirDocente(s, (await buscarAtividade(s, id)).turmaId)
  await consultar('delete from atividades where id = $1', [id])
}

export async function apagarAula(s: Sessao, id: string) {
  await conferirEscolaAberta(s)
  const [a] = await consultar<{ turma_id: string }>('select turma_id from aulas where id = $1', [id])
  if (!a) throw naoEncontrado('Aula')
  await conferirDocente(s, a.turma_id)
  await consultar('delete from aulas where id = $1', [id])
}

/** A planilha encontra o estudante pelo nome, então dois iguais não podem existir. */
export async function editarAluno(s: Sessao, id: string, d: z.infer<typeof edicaoAluno>) {
  await conferirEscolaAberta(s)
  const [igual] = await consultar(`select 1 from usuarios where escola_id = $1 and papel = 'aluno' and lower(nome) = lower($2) and id <> $3`, [s.escolaId, d.nome, id])
  if (igual) throw new ErroHttp(409, 'Já existe um estudante com esse nome')
  const [ok] = await consultar(`update usuarios set nome = $3 where escola_id = $1 and id = $2 and papel = 'aluno' returning id`, [s.escolaId, id, d.nome])
  if (!ok) throw naoEncontrado('Estudante')
}
