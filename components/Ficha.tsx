import Link from 'next/link'
import type { fichaDoAluno } from '../lib/sala.ts'
import { data, num } from './Campo.tsx'

type Dados = Awaited<ReturnType<typeof fichaDoAluno>>
export const Frequencia = ({ v }: { v: number | null }) => v === null ? <>–</> : <span className={`etiqueta ${v < 75 ? 'ruim' : 'boa'}`}>{v}%</span>
export const Media = ({ v }: { v: number | null }) => <>{v === null ? '–' : num(v)}</>

export function Ficha({ d }: { d: Dados }) {
  return (
    <div className="pilha ficha">
      <h2>Notas e faltas por disciplina</h2>
      <div className="rolar"><table><thead><tr><th>Disciplina</th><th className="n">Média</th><th className="n">Faltas</th><th className="n">Frequência</th></tr></thead>
        <tbody>{d.disciplinas.map((x) => <tr key={x.turmaId}><td><Link href={`/painel/turmas/${x.turmaId}`}>{x.disciplina}</Link><br /><small>{x.turma}</small></td><td className="n"><Media v={x.media} /></td><td className="n">{x.faltas} de {x.aulas}</td><td className="n"><Frequencia v={x.frequencia} /></td></tr>)}</tbody></table></div>
      <h2>Atividades</h2>
      {d.atividades.length ? <ul className="lista">{d.atividades.map((a) => <li key={a.id}><div><Link href={`/painel/atividades/${a.id}`}>{a.titulo}</Link><br /><small>{a.disciplina}, até {data(a.prazo)}</small></div>
        <span className={`etiqueta ${a.entregue ? 'boa' : a.vencida ? 'ruim' : ''}`}>{a.nota !== null ? `Nota ${num(a.nota)} de ${num(a.valor)}` : a.entregue ? 'Entregue, sem nota' : a.vencida ? 'Não entregue' : 'Para entregar'}</span></li>)}</ul> : <p className="vazio">Nenhuma atividade ainda.</p>}
      <h2>Faltas</h2>
      {d.faltas.length ? <ul className="lista">{d.faltas.map((f) => <li key={f.data + f.disciplina}><div>{data(f.data)}, {f.disciplina}<br /><small>{f.conteudo}</small></div></li>)}</ul> : <p className="vazio">Nenhuma falta registrada.</p>}
    </div>
  )
}
