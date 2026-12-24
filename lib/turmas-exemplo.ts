// Turmas de demonstração com nomes inventados: combinações de listas fixas, nenhuma pessoa real.
import { consultar } from './db.ts'
import { abrirSessao, buscarSessao } from './contas.ts'
import { enviarMensagem } from './chat.ts'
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
  // As duas primeiras turmas de exemplo nasceram antes de existir o curso.
  await consultar(`update turmas t set curso = 'Informática' from usuarios g where g.escola_id = t.escola_id and g.login = 'gestor@exemplo.br' and t.curso = '' and t.nome in ('1º ano A', '2º ano B')`)
  const [demo] = await consultar<{ gestor: string; professor: string }>(
    `select g.id gestor, p.id professor from usuarios g join usuarios p on p.escola_id = g.escola_id and p.login = 'professora@exemplo.br'
     where g.login = 'gestor@exemplo.br' and not exists (select 1 from turmas t where t.escola_id = g.escola_id and t.nome = $1)`, [TURMAS[0].nome])
  if (!demo) return null
  const gestor = (await buscarSessao(await abrirSessao(demo.gestor)))!
  const [{ ano }] = await consultar<{ ano: number }>('select extract(year from hoje())::int ano')
  // Sem limite, para quem testa poder adicionar todas as matérias.
  await consultar(`update escolas set plano = 'escola' where id = $1`, [gestor.escolaId])
  let i = 0
  return importarTurmas(gestor, { professor: demo.professor, ano, turmas: TURMAS.map((t) => ({ nome: t.nome, curso: t.nome.split(' ')[1], disciplinas: t.disciplinas, alunos: Array.from({ length: t.alunos }, () => nomeInventado(i++)) })) })
}

/** PDF de uma página, montado à mão para não guardar binário no repositório. */
export function pdfSimples(titulo: string, linhas: string[]) {
  const t = (x: string) => x.replace(/[\\()]/g, '\\$&')
  const texto = `BT /F1 18 Tf 60 780 Td (${t(titulo)}) Tj /F1 12 Tf 0 -34 Td 20 TL ${linhas.map((l) => `(${t(l)}) Tj T*`).join(' ')} ET`
  const objetos = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${texto.length} >>\nstream\n${texto}\nendstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>']
  let pdf = '%PDF-1.4\n'
  const posicoes = objetos.map((o, i) => { const p = pdf.length; pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; return p })
  const xref = pdf.length
  pdf += `xref\n0 6\n0000000000 65535 f \n${posicoes.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer << /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return new Uint8Array(Buffer.from(pdf, 'latin1'))
}

/** Uma atividade em PDF no chat da turma em que o aluno de teste está. Esta não expira. */
export async function criarChatExemplo() {
  const [t] = await consultar<{ id: string; professor: string }>(
    `select t.id, t.professor_id professor from turmas t join usuarios p on p.id = t.professor_id and p.login = 'professora@exemplo.br'
      where t.nome = '1º ano A' and t.disciplina = 'Robótica' and not exists (select 1 from mensagens m where m.turma_id = t.id and m.expira_em is null)`)
  if (!t) return false
  const prof = (await buscarSessao(await abrirSessao(t.professor)))!
  const pdf = pdfSimples('Atividade: semáforo com três LEDs', ['1. Ligue os LEDs verde, amarelo e vermelho nos pinos 8, 9 e 10.', '2. Use um resistor de 220 ohms em cada LED.',
    '3. Verde por 5 segundos, amarelo por 2 e vermelho por 5.', '4. Explique com suas palavras por que o amarelo é necessário.', '', 'Entregue pela tela de atividades até a data combinada.'])
  const { id } = await enviarMensagem(prof, t.id, { texto: 'Pessoal, segue o roteiro da montagem de hoje.', arquivo: 'Semáforo com três LEDs.pdf' }, pdf)
  await consultar('update mensagens set expira_em = null where id = $1', [id])
  return true
}
