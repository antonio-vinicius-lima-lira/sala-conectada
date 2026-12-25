import { app, NOME_PAPEL } from './config.ts'
import type { Sessao } from './contas.ts'
import { banco } from './db.ts'
import type { Aba, Celula } from './excel.ts'

type Consulta = [nome: string, colunas: string[], sql: string]

// Troca o código guardado no banco pelo nome que aparece na tela.
const caso = (campo: string, nomes: Record<string, string>) => `case ${campo} ${Object.entries(nomes).map(([k, v]) => `when '${k}' then '${v}'`).join(' ')} end`
const PERFIL = caso('papel', NOME_PAPEL)

export const FORA = ['Senhas.', 'Conversas e arquivos do chat, que só o professor e os alunos da turma podem abrir.']
const DA_TURMA = 't.nome turma, t.ano, t.disciplina'
const CONSULTAS: Consulta[] = [
  ['Estudantes', ['Nome', 'Login', 'Acesso liberado'], `select nome, login, ativo from usuarios where escola_id = $1 and papel = 'aluno' order by lower(nome), id`],
  ['Matérias', ['Turma', 'Ano', 'Matéria', 'Curso', 'Professor'], `select ${DA_TURMA}, t.curso, p.nome professor from turmas t join usuarios p on p.id = t.professor_id where t.escola_id = $1 order by t.ano, t.nome, t.disciplina`],
  ['Matrículas', ['Turma', 'Ano', 'Matéria', 'Estudante'], `select ${DA_TURMA}, u.nome estudante from matriculas m join turmas t on t.id = m.turma_id join usuarios u on u.id = m.aluno_id where t.escola_id = $1 order by t.ano, t.nome, t.disciplina, lower(u.nome)`],
  ['Aulas', ['Turma', 'Ano', 'Matéria', 'Data', 'Conteúdo'], `select ${DA_TURMA}, a.data, a.conteudo from aulas a join turmas t on t.id = a.turma_id where t.escola_id = $1 order by t.ano, t.nome, t.disciplina, a.data`],
  ['Chamada', ['Turma', 'Ano', 'Matéria', 'Data', 'Estudante', 'Presente'], `select ${DA_TURMA}, a.data, u.nome estudante, p.presente from presencas p join aulas a on a.id = p.aula_id join turmas t on t.id = a.turma_id join usuarios u on u.id = p.aluno_id where t.escola_id = $1 order by t.ano, t.nome, t.disciplina, a.data, lower(u.nome)`],
  ['Atividades', ['Turma', 'Ano', 'Matéria', 'Título', 'O que fazer', 'Prazo', 'Valor'], `select ${DA_TURMA}, a.titulo, a.descricao, a.prazo, a.valor from atividades a join turmas t on t.id = a.turma_id where t.escola_id = $1 order by t.ano, t.nome, t.disciplina, a.prazo, a.titulo`],
  ['Entregas e notas', ['Turma', 'Ano', 'Matéria', 'Atividade', 'Estudante', 'Resposta', 'Enviada em', 'Nota', 'Valor', 'Comentário do professor'], `select ${DA_TURMA}, a.titulo, u.nome estudante, e.resposta, e.enviada_em, e.nota, a.valor, e.devolutiva from entregas e join atividades a on a.id = e.atividade_id join turmas t on t.id = a.turma_id join usuarios u on u.id = e.aluno_id where t.escola_id = $1 order by t.ano, t.nome, t.disciplina, a.prazo, a.titulo, lower(u.nome)`],
  ['Equipe', ['Nome', 'Login', 'Perfil', 'Acesso liberado'], `select nome, login, ${PERFIL} perfil, ativo from usuarios where escola_id = $1 and papel <> 'aluno' order by lower(nome), id`],
]
export const ABAS = CONSULTAS.map(([nome]) => nome)

/** Tudo o que a escola cadastrou, uma aba por assunto. Senhas nunca saem. */
export async function reunirDados(s: Sessao): Promise<Aba[]> {
  const abas = await (await banco()).tx(async (c) => {
    // As consultas enxergam o mesmo instante: ninguém muda nada no meio do backup.
    await c.query('set transaction isolation level repeatable read, read only')
    const r: Aba[] = []
    for (const [nome, colunas, sql] of CONSULTAS) {
      const linhas = await c.query<Record<string, Celula>>(sql, [s.escolaId])
      r.push({ nome, colunas, linhas: linhas.map((l) => Object.values(l)) })
    }
    return r
  })
  return [{ nome: 'Resumo', colunas: ['Item', 'Valor'], linhas: [['Sistema', app.nome], ['Escola', s.escola], ['Gerado em', new Date()], ['Gerado por', s.nome], ...abas.map((a): Celula[] => [a.nome, a.linhas.length]), ...FORA.map((f): Celula[] => ['Não entra no backup', f])] }, ...abas]
}
