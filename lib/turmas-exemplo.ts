// Turmas de demonstração com nomes inventados: combinações de listas fixas, nenhuma pessoa real.
import { consultar } from './db.ts'
import { abrirSessao, buscarSessao } from './contas.ts'
import { importarTurmas } from './sala.ts'

const NOMES = ['Abel', 'Aurora', 'Benício', 'Cecília', 'Dante', 'Eloá', 'Fausto', 'Flora', 'Gael', 'Heloísa', 'Ícaro', 'Íris', 'Joaquim', 'Jade', 'Levi', 'Lívia', 'Martim', 'Maitê', 'Noah', 'Olívia', 'Otávio', 'Pérola', 'Ravi', 'Serena', 'Tomás', 'Valentina', 'Vicente', 'Zoé', 'Ziraldo']
const SOBRENOMES = ['Amoreira', 'Brisa', 'Campestre', 'Dourado', 'Estrela', 'Figueira', 'Girassol', 'Horizonte', 'Ipê', 'Jacarandá']

/** Quantidade de alunos e disciplinas de cada turma. */
export const TURMAS = [
  { nome: '100 Informática', alunos: 40, disciplinas: ['Robótica Educacional'] },
  { nome: '101 Informática', alunos: 40, disciplinas: ['Robótica Educacional', 'Introdução a Algoritmos'] },
  { nome: '102 Administração', alunos: 39, disciplinas: ['Robótica Educacional'] },
  { nome: '103 Agropecuária', alunos: 39, disciplinas: ['Robótica Educacional'] },
  { nome: '200 Administração', alunos: 33, disciplinas: ['Estudo Orientado'] },
  { nome: '201 Agropecuária', alunos: 31, disciplinas: ['Estudo Orientado'] },
  { nome: '203 Informática', alunos: 31, disciplinas: ['Estrutura de Dados', 'Análise de Sistemas'] },
  { nome: '204 Informática', alunos: 30, disciplinas: ['Estrutura de Dados', 'Análise de Sistemas'] },
]

export const nomeInventado = (i: number) => `${NOMES[i % NOMES.length]} ${SOBRENOMES[Math.floor(i / NOMES.length)]}`

/** Acrescenta as turmas à escola de demonstração. Pode rodar de novo: não repete nada. */
export async function criarTurmasExemplo() {
  const [demo] = await consultar<{ gestor: string; professor: string }>(
    `select g.id gestor, p.id professor from usuarios g join usuarios p on p.escola_id = g.escola_id and p.login = 'professora@exemplo.br'
     where g.login = 'gestor@exemplo.br' and not exists (select 1 from turmas t where t.escola_id = g.escola_id and t.nome = $1)`, [TURMAS[0].nome])
  if (!demo) return null
  const gestor = (await buscarSessao(await abrirSessao(demo.gestor)))!
  const [{ ano }] = await consultar<{ ano: number }>('select extract(year from hoje())::int ano')
  // Sem limite, para quem testa poder adicionar todas as matérias.
  await consultar(`update escolas set plano = 'escola' where id = $1`, [gestor.escolaId])
  let i = 0
  return importarTurmas(gestor, { professor: demo.professor, ano, turmas: TURMAS.map((t) => ({ nome: t.nome, disciplinas: t.disciplinas, alunos: Array.from({ length: t.alunos }, () => nomeInventado(i++)) })) })
}
