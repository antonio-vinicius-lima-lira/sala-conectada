import { z } from 'zod'
import { ENSINAM } from './config.ts'
import { conferirLimite, texto, type Sessao } from './contas.ts'
import { banco, consultar, type Conexao } from './db.ts'
import { ErroHttp, naoEncontrado, proibido } from './erros.ts'
import { nomeDoCurso } from './materias.ts'

const curso = z.string().trim().max(80).default('')
export const novaTurma = z.object({ turma: texto(60), curso, disciplina: texto(80), ano: z.coerce.number().int().min(2000).max(2100), professor: z.uuid() })
export const novaMateria = z.object({ turma: texto(60), disciplina: texto(80) })
export const novaAtividade = z.object({ titulo: texto(), descricao: texto(4000), prazo: z.iso.date(), valor: z.coerce.number().positive().max(100) })
export const novaAula = z.object({ data: z.iso.date(), conteudo: texto(1000), presentes: z.array(z.uuid()).default([]) })
export const novaEntrega = z.object({ resposta: texto(8000) })
export const novaNota = z.object({ aluno: z.uuid(), nota: z.coerce.number().min(0), devolutiva: z.string().trim().max(2000).default('') })

export interface Turma { professorId: string; id: string; nome: string; disciplina: string; ano: number; professor: string; alunos: number }

// Regra de acesso em um lugar só: gestor e administrativo veem todas, professor as que dá, aluno as que cursa.
const ENSINA = `('${ENSINAM.join("', '")}')`
const VISIVEL = `t.escola_id = $1 and ($3 in ('gestor', 'secretaria') or t.professor_id = $2::uuid
  or exists (select 1 from matriculas m where m.turma_id = t.id and m.aluno_id = $2::uuid))`
// Entrega de quem saiu da turma fica guardada, mas não conta.
const MATRICULADO = 'exists (select 1 from matriculas m where m.turma_id = a.turma_id and m.aluno_id = e.aluno_id)'
const quem = (s: Sessao) => [s.escolaId, s.usuarioId, s.papel]

export interface TurmaDoCurso { nome: string; ano: number; curso: string; alunos: number }

/** Uma linha por turma, sem repetir por matéria. O professor vê só as turmas em que dá aula. */
export const turmasPorCurso = (s: Sessao) => consultar<TurmaDoCurso>(
  `select t.nome, t.ano, max(t.curso) curso, count(distinct m.aluno_id) alunos from turmas t left join matriculas m on m.turma_id = t.id
    where ${VISIVEL} group by t.nome, t.ano order by max(t.curso) = '', max(t.curso), t.ano desc, t.nome`, quem(s))

export async function estudantesDaTurma(s: Sessao, nome: string, ano: number) {
  const turma = (await turmasPorCurso(s)).find((t) => t.nome === nome && t.ano === ano)
  if (!turma) throw naoEncontrado('Turma')
  const estudantes = await consultar<{ id: string; nome: string }>(
    `select distinct u.id, u.nome from turmas t join matriculas m on m.turma_id = t.id join usuarios u on u.id = m.aluno_id
      where ${VISIVEL} and t.nome = $4 and t.ano = $5 order by u.nome`, [...quem(s), nome, ano])
  return { ...turma, estudantes }
}

export const listarTurmas = (s: Sessao) => consultar<Turma>(
  `select t.id, t.nome, t.disciplina, t.ano, t.professor_id "professorId", u.nome professor,
          (select count(*) from matriculas m where m.turma_id = t.id) alunos
     from turmas t join usuarios u on u.id = t.professor_id
    where ${VISIVEL} order by t.ano desc, t.nome, t.disciplina`, quem(s))

export async function buscarTurma(s: Sessao, id: string) {
  const [t] = await consultar<Turma>(
    `select t.id, t.nome, t.disciplina, t.ano, t.professor_id "professorId", u.nome professor, 0 alunos
       from turmas t join usuarios u on u.id = t.professor_id where ${VISIVEL} and t.id = $4`, [...quem(s), id])
  if (!t) throw naoEncontrado('Turma')
  return t
}

export async function conferirPapel(s: Sessao, id: string, papel: 'professor' | 'aluno') {
  const [u] = await consultar('select 1 from usuarios where escola_id = $1 and id = $2 and ativo and papel = any($3::text[])',
    [s.escolaId, id, papel === 'professor' ? ENSINAM : [papel]])
  if (!u) throw new ErroHttp(422, `Escolha um ${papel} ativo desta escola`)
}

/** Ver a turma não basta: chamada, atividade e nota são só de quem dá a aula. */
export async function conferirDocente(s: Sessao, turma: string) {
  const t = await buscarTurma(s, turma)
  if (t.professorId !== s.usuarioId || !ENSINAM.includes(s.papel)) throw proibido()
}

interface NovaMateria { nome: string; ano: number; curso: string; disciplina: string; professor: string }

/** Cria a matéria na turma. Se a turma já existe no ano, vale o curso dela e os alunos entram junto. */
async function abrirMateria(c: Conexao, s: Sessao, d: NovaMateria) {
  const irmas = await c.query<{ id: string; curso: string; disciplina: string; professor: string; ensina: boolean }>(
    `select t.id, t.curso, t.disciplina, u.nome professor, u.papel in ${ENSINA} and u.ativo ensina from turmas t join usuarios u on u.id = t.professor_id where t.escola_id = $1 and t.nome = $2 and t.ano = $3`, [s.escolaId, d.nome, d.ano])
  const ja = irmas.find((i) => i.disciplina.toLocaleLowerCase('pt-BR') === d.disciplina.toLocaleLowerCase('pt-BR'))
  if (ja && !ja.ensina) { // quem dava a aula saiu ou não é professor: a matéria passa para o novo, com notas e faltas
    await c.query('update turmas set professor_id = $2 where id = $1', [ja.id, d.professor])
    return { id: ja.id }
  }
  if (ja) throw new ErroHttp(409, `${d.disciplina} já existe nessa turma, com ${ja.professor}`)
  await conferirLimite(c, s, 'turmas')
  const [t] = await c.query<{ id: string }>(
    'insert into turmas (escola_id, nome, disciplina, ano, professor_id, curso) values ($1, $2, $3, $4, $5, $6) returning id',
    [s.escolaId, d.nome, d.disciplina, d.ano, d.professor, irmas.length ? irmas[0].curso : nomeDoCurso(d.curso)])
  if (irmas.length) await c.query(
    `insert into matriculas (escola_id, turma_id, aluno_id)
     select distinct $1::uuid, $2::uuid, m.aluno_id from matriculas m join turmas t on t.id = m.turma_id
      where t.escola_id = $1 and t.nome = $3 and t.ano = $4`, [s.escolaId, t.id, d.nome, d.ano])
  return t
}

export async function criarTurma(s: Sessao, d: z.input<typeof novaTurma>) {
  const { turma: nome, ...resto } = novaTurma.parse(d)
  await conferirPapel(s, resto.professor, 'professor')
  return (await banco()).tx((c) => abrirMateria(c, s, { nome, ...resto }))
}

export interface Sala { nome: string; ano: number; curso: string; disciplinas: string[] }

/** Turmas do ano mais recente, para escolher. Traz só nome, curso e matérias, não os alunos. */
export const listarSalas = (s: Sessao) => consultar<Sala>(
  `select t.nome, ano, max(curso) curso, coalesce(array_agg(disciplina order by disciplina) filter (where u.papel in ${ENSINA} and u.ativo), '{}') disciplinas
     from turmas t join usuarios u on u.id = t.professor_id
    where t.escola_id = $1 and ano = (select max(ano) from turmas where escola_id = $1) group by t.nome, ano order by t.nome`, [s.escolaId])

/** O professor escolhe a turma e a matéria. */
export async function assumirMateria(s: Sessao, d: z.infer<typeof novaMateria>) {
  await conferirPapel(s, s.usuarioId, 'professor')
  return (await banco()).tx(async (c) => {
    const [sala] = await c.query<{ nome: string; ano: number }>('select nome, ano from turmas where escola_id = $1 and nome = $2 order by ano desc limit 1', [s.escolaId, d.turma])
    if (!sala) throw naoEncontrado('Turma')
    return abrirMateria(c, s, { ...sala, curso: '', disciplina: d.disciplina, professor: s.usuarioId })
  })
}

export async function matricular(s: Sessao, turma: string, aluno: string) {
  await buscarTurma(s, turma)
  await conferirPapel(s, aluno, 'aluno')
  await consultar('insert into matriculas (escola_id, turma_id, aluno_id) values ($1, $2, $3)', [s.escolaId, turma, aluno])
}

export const alunosForaDaTurma = (s: Sessao, turma: string) => consultar<{ id: string; nome: string }>(
  `select id, nome from usuarios u where escola_id = $1 and papel = 'aluno' and ativo
      and not exists (select 1 from matriculas m where m.turma_id = $2 and m.aluno_id = u.id) order by nome`, [s.escolaId, turma])

export const listarProfessores = (s: Sessao) => consultar<{ id: string; nome: string }>(
  `select id, nome from usuarios where escola_id = $1 and papel in ${ENSINA} and ativo order by nome`, [s.escolaId])

export interface Desempenho { id: string; nome: string; turmaId: string; turma: string; disciplina: string; media: number | null; aulas: number; faltas: number; frequencia: number | null }

/**
 * Média de 0 a 10, faltas e frequência por aluno e disciplina. Conta as atividades corrigidas e as que venceram sem entrega (zero).
 * Cada pessoa só recebe o que pode ver: o aluno, as próprias linhas; o professor, as turmas que dá.
 */
export const desempenho = (s: Sessao, f: { turma?: string; aluno?: string; nomeTurma?: string }) => consultar<Desempenho>(
  `select u.id, u.nome, t.id "turmaId", t.nome turma, t.disciplina, round(n.pontos * 10 / n.possiveis, 1) media,
          f.aulas, f.faltas, round((f.aulas - f.faltas) * 100.0 / nullif(f.aulas, 0)) frequencia
     from matriculas m join usuarios u on u.id = m.aluno_id join turmas t on t.id = m.turma_id
     cross join lateral (
       select sum(coalesce(e.nota, 0)) pontos, sum(a.valor) possiveis
         from atividades a left join entregas e on e.atividade_id = a.id and e.aluno_id = m.aluno_id
        where a.turma_id = m.turma_id and (e.nota is not null or (e.atividade_id is null and a.prazo < hoje()))
     ) n
     cross join lateral (
       select count(*) aulas, count(*) filter (where not p.presente) faltas
         from presencas p join aulas x on x.id = p.aula_id where x.turma_id = m.turma_id and p.aluno_id = m.aluno_id
     ) f
    where ${VISIVEL} and ($3 <> 'aluno' or m.aluno_id = $2::uuid)
      and ($4::uuid is null or t.id = $4::uuid) and ($5::uuid is null or u.id = $5::uuid) and ($6::text is null or t.nome = $6)
    order by u.nome, t.disciplina`, [...quem(s), f.turma ?? null, f.aluno ?? null, f.nomeTurma ?? null])

export async function boletim(s: Sessao, turma: string) {
  await buscarTurma(s, turma)
  return desempenho(s, { turma })
}

/** Ficha do aluno. Quem não tem turma em comum com ele recebe 404. */
export async function fichaDoAluno(s: Sessao, aluno: string) {
  const disciplinas = await desempenho(s, { aluno })
  if (!disciplinas.length) throw naoEncontrado('Aluno')
  const turmas = disciplinas.map((d) => d.turmaId)
  const [faltas, atividades] = await Promise.all([
    consultar<{ data: string; disciplina: string; conteudo: string }>(
      `select x.data, t.disciplina, x.conteudo from presencas p join aulas x on x.id = p.aula_id join turmas t on t.id = x.turma_id
        where p.aluno_id = $1 and not p.presente and t.id = any($2::uuid[]) order by x.data desc`, [aluno, turmas]),
    consultar<{ id: string; titulo: string; disciplina: string; prazo: string; valor: number; nota: number | null; entregue: boolean; vencida: boolean }>(
      `select a.id, a.titulo, t.disciplina, a.prazo, a.valor, e.nota, e.atividade_id is not null entregue, a.prazo < hoje() vencida
         from atividades a join turmas t on t.id = a.turma_id left join entregas e on e.atividade_id = a.id and e.aluno_id = $1
        where t.id = any($2::uuid[])
        order by (e.atividade_id is null and a.prazo >= hoje()) desc, case when e.atividade_id is null and a.prazo >= hoje() then a.prazo end, a.prazo desc`, [aluno, turmas])])
  return { nome: disciplinas[0].nome, disciplinas, faltas, atividades }
}

export const turmasVisiveis = async (s: Sessao) => [...new Set((await listarTurmas(s)).map((t) => t.nome))]

/** Grava a aula e a chamada inteira juntas. Refazer a chamada do mesmo dia corrige a anterior. */
export async function registrarAula(s: Sessao, turma: string, d: z.infer<typeof novaAula>) {
  await conferirDocente(s, turma)
  return (await banco()).tx(async (c) => {
    const [{ futura }] = await c.query('select $1::date > hoje() futura', [d.data])
    if (futura) throw new ErroHttp(422, 'A aula não pode ter data futura')
    const [aula] = await c.query<{ id: string }>(
      `insert into aulas (turma_id, data, conteudo) values ($1, $2, $3)
       on conflict (turma_id, data) do update set conteudo = excluded.conteudo returning id`, [turma, d.data, d.conteudo])
    await c.query(
      `insert into presencas (aula_id, aluno_id, presente)
       select $1, aluno_id, aluno_id = any($3::uuid[]) from matriculas where turma_id = $2
       on conflict (aula_id, aluno_id) do update set presente = excluded.presente`, [aula.id, turma, d.presentes])
    return aula
  })
}

export async function listarAulas(s: Sessao, turma: string) {
  await buscarTurma(s, turma)
  return consultar<{ id: string; data: string; conteudo: string; presentes: number; total: number; presente: boolean | null }>(
    `select a.id, a.data, a.conteudo, count(p.*) filter (where p.presente) presentes, count(p.*) total,
            bool_or(p.presente) filter (where p.aluno_id = $2) presente
       from aulas a left join presencas p on p.aula_id = a.id where a.turma_id = $1
      group by a.id order by a.data desc`, [turma, s.usuarioId])
}

export async function criarAtividade(s: Sessao, turma: string, d: z.infer<typeof novaAtividade>) {
  await conferirDocente(s, turma)
  const [a] = await consultar<{ id: string }>(
    'insert into atividades (turma_id, titulo, descricao, prazo, valor) values ($1, $2, $3, $4, $5) returning id',
    [turma, d.titulo, d.descricao, d.prazo, d.valor])
  return a
}

export async function listarAtividades(s: Sessao, turma: string) {
  await buscarTurma(s, turma)
  return consultar<{ id: string; titulo: string; prazo: string; valor: number; vencida: boolean; entregas: number; corrigidas: number; entregue: boolean; nota: number | null }>(
    `select a.id, a.titulo, a.prazo, a.valor, a.prazo < hoje() vencida, count(e.*) entregas, count(e.nota) corrigidas,
            coalesce(bool_or(e.aluno_id = $2), false) entregue, max(e.nota) filter (where e.aluno_id = $2) nota
       from atividades a left join entregas e on e.atividade_id = a.id and ${MATRICULADO}
      where a.turma_id = $1 group by a.id order by a.prazo desc, a.criada_em desc`, [turma, s.usuarioId])
}

export async function buscarAtividade(s: Sessao, id: string) {
  const [a] = await consultar<{ id: string; titulo: string; descricao: string; prazo: string; valor: number; vencida: boolean; turmaId: string; turma: string; professorId: string }>(
    `select a.id, a.titulo, a.descricao, a.prazo, a.valor, a.prazo < hoje() vencida, t.id "turmaId", t.professor_id "professorId", t.nome || ' · ' || t.disciplina turma
       from atividades a join turmas t on t.id = a.turma_id where ${VISIVEL} and a.id = $4`, [...quem(s), id])
  if (!a) throw naoEncontrado('Atividade')
  return a
}

export interface Entrega { alunoId: string; aluno: string; resposta: string | null; enviada_em: Date | null; nota: number | null; devolutiva: string | null }

export async function listarEntregas(s: Sessao, atividade: string) {
  const a = await buscarAtividade(s, atividade)
  return consultar<Entrega>(
    `select u.id "alunoId", u.nome aluno, e.resposta, e.enviada_em, e.nota, e.devolutiva
       from matriculas m join usuarios u on u.id = m.aluno_id
       left join entregas e on e.aluno_id = u.id and e.atividade_id = $1
      where m.turma_id = $2 and ($3 <> 'aluno' or u.id = $4::uuid) order by e.enviada_em nulls last, u.nome`,
    [atividade, a.turmaId, s.papel, s.usuarioId])
}

/** O aluno pode reenviar até o prazo, desde que o professor ainda não tenha corrigido. */
export async function entregar(s: Sessao, atividade: string, d: z.infer<typeof novaEntrega>) {
  const a = await buscarAtividade(s, atividade)
  if (a.vencida) throw new ErroHttp(422, 'O prazo desta atividade já acabou')
  const [e] = await consultar(
    `insert into entregas (atividade_id, aluno_id, resposta) values ($1, $2, $3)
     on conflict (atividade_id, aluno_id) do update set resposta = excluded.resposta, enviada_em = now()
      where entregas.nota is null returning atividade_id`, [atividade, s.usuarioId, d.resposta])
  if (!e) throw new ErroHttp(409, 'Esta entrega já foi corrigida')
}

export async function corrigir(s: Sessao, atividade: string, d: z.infer<typeof novaNota>) {
  const a = await buscarAtividade(s, atividade)
  await conferirDocente(s, a.turmaId)
  if (d.nota > a.valor) throw new ErroHttp(422, `A nota máxima é ${a.valor}`)
  const [e] = await consultar(
    'update entregas set nota = $3, devolutiva = $4 where atividade_id = $1 and aluno_id = $2 returning atividade_id',
    [atividade, d.aluno, d.nota, d.devolutiva])
  if (!e) throw new ErroHttp(422, 'Este aluno ainda não entregou')
}

export const aCorrigir = (s: Sessao) => consultar<{ id: string; titulo: string; turma: string; n: number }>(
  `select a.id, a.titulo, t.nome || ' · ' || t.disciplina turma, count(*) n from entregas e join atividades a on a.id = e.atividade_id
     join turmas t on t.id = a.turma_id where t.professor_id = $1 and e.nota is null and ${MATRICULADO} group by a.id, t.id order by a.prazo`, [s.usuarioId])

export const importacao = z.object({
  ano: z.coerce.number().int().min(2000).max(2100),
  professor: z.uuid(),
  turmas: z.array(z.object({ nome: texto(60), curso, disciplinas: z.array(texto(80)).min(1).max(10), alunos: z.array(texto()).min(1).max(120) })).min(1).max(60),
})

const chave = (nome: string) => nome.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR')

/** Tudo ou nada. Pode repetir a mesma planilha: só entra o que ainda falta. */
export async function importarTurmas(s: Sessao, d: z.input<typeof importacao>) {
  await conferirPapel(s, d.professor, 'professor')
  const nomes = d.turmas.flatMap((t) => t.alunos.map((a) => a.replace(/\s+/g, ' ')))
  const vistos = new Set<string>()
  for (const n of nomes) {
    // Sem outro dado, não dá para saber se é a mesma pessoa. Melhor avisar do que misturar notas.
    if (vistos.has(chave(n))) throw new ErroHttp(422, `“${n}” aparece mais de uma vez. Diferencie os nomes na planilha.`)
    vistos.add(chave(n))
  }
  return (await banco()).tx(async (c) => {
    await conferirLimite(c, s, 'turmas') // também trava a escola: duas importações não se cruzam
    const ids = new Map((await c.query<{ id: string; nome: string }>(`select id, nome from usuarios where escola_id = $1 and papel = 'aluno'`, [s.escolaId])).map((u) => [chave(u.nome), u.id]))
    const novos = nomes.filter((n) => !ids.has(chave(n)))
    for (const u of await c.query<{ id: string; nome: string }>(
      `insert into usuarios (escola_id, nome, papel) select $1, n, 'aluno' from unnest($2::text[]) n returning id, nome`, [s.escolaId, novos])) ids.set(chave(u.nome), u.id)
    let turmas = 0
    for (const t of d.turmas) if (t.curso) // turma antiga sem curso recebe o da planilha
      await c.query(`update turmas set curso = $4 where escola_id = $1 and nome = $2 and ano = $3 and curso = ''`, [s.escolaId, t.nome, d.ano, nomeDoCurso(t.curso)])
    for (const t of d.turmas) for (const disciplina of new Set(t.disciplinas)) {
      let [turma] = await c.query<{ id: string }>('select id from turmas where escola_id = $1 and nome = $2 and disciplina = $3 and ano = $4', [s.escolaId, t.nome, disciplina, d.ano])
      if (!turma) {
        await conferirLimite(c, s, 'turmas')
        ;[turma] = await c.query<{ id: string }>('insert into turmas (escola_id, nome, disciplina, ano, professor_id, curso) values ($1, $2, $3, $4, $5, $6) returning id', [s.escolaId, t.nome, disciplina, d.ano, d.professor, nomeDoCurso(t.curso ?? '')])
        turmas++
      }
      await c.query('insert into matriculas (escola_id, turma_id, aluno_id) select $1, $2, a from unnest($3::uuid[]) a on conflict do nothing',
        [s.escolaId, turma.id, t.alunos.map((a) => ids.get(chave(a)))])
    }
    return { turmas, alunos: novos.length }
  })
}
