import Link from 'next/link'
import { Frequencia, Media } from '../../../components/Ficha.tsx'
import { EQUIPE } from '../../../lib/config.ts'
import { desempenho, turmasVisiveis } from '../../../lib/sala.ts'
import { exigir } from '../../../lib/web.ts'

export const metadata = { title: 'Notas e faltas' }

export default async function Acompanhar({ searchParams }: { searchParams: Promise<{ turma?: string; atencao?: string }> }) {
  const s = await exigir(...EQUIPE)
  const q = await searchParams
  const turmas = await turmasVisiveis(s)
  const turma = turmas.includes(String(q.turma)) ? String(q.turma) : turmas[0]
  const todas = turma ? await desempenho(s, { nomeTurma: turma }) : []
  const linhas = q.atencao ? todas.filter((l) => (l.frequencia ?? 100) < 75 || (l.media ?? 10) < 6) : todas
  return (
    <><div><h1>Notas e faltas</h1><p>{s.papel === 'professor' ? 'Das turmas e disciplinas que você dá.' : 'De todas as turmas da escola.'}</p></div>
      {turma ? <>
        <form className="filtros"><label className="campo"><span>Turma</span><select name="turma" defaultValue={turma}>{turmas.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label className="marcar"><input type="checkbox" name="atencao" value="1" defaultChecked={!!q.atencao} />Só média abaixo de 6 ou frequência abaixo de 75%</label><button>Mostrar</button></form>
        {linhas.length ? <div className="rolar"><table><thead><tr><th>Aluno</th><th>Disciplina</th><th className="n">Média</th><th className="n">Faltas</th><th className="n">Frequência</th></tr></thead>
          <tbody>{linhas.map((l) => <tr key={l.id + l.turmaId}><td><Link href={`/painel/alunos/${l.id}`}>{l.nome}</Link></td><td>{l.disciplina}</td><td className="n"><Media v={l.media} /></td><td className="n">{l.faltas} de {l.aulas}</td><td className="n"><Frequencia v={l.frequencia} /></td></tr>)}</tbody></table></div>
          : <p className="vazio">{q.atencao ? 'Ninguém nessa situação nesta turma.' : 'Nenhum aluno nesta turma.'}</p>}
      </> : <p className="vazio">Nenhuma turma para acompanhar ainda.</p>}</>
  )
}
