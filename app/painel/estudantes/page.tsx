import Link from 'next/link'
import { CADASTRO, EQUIPE } from '../../../lib/config.ts'
import { estudantesDaTurma } from '../../../lib/sala.ts'
import { exigir, ou404 } from '../../../lib/web.ts'

export const metadata = { title: 'Estudantes' }

export default async function Estudantes({ searchParams }: { searchParams: Promise<{ turma?: string; ano?: string }> }) {
  const s = await exigir(...EQUIPE)
  const q = await searchParams
  const t = await ou404(estudantesDaTurma(s, String(q.turma ?? ''), Number(q.ano)))
  return (
    <><div className="cabeca"><div><p><Link href="/painel">Turmas</Link></p><h1>{t.nome}</h1><p>{t.curso || 'Sem curso técnico'}, {t.ano}. {t.estudantes.length} {t.estudantes.length === 1 ? 'estudante' : 'estudantes'}.</p></div>
        {s.papel === CADASTRO && <Link className="botao leve" href={`/painel/estudantes/editar?turma=${encodeURIComponent(t.nome)}&ano=${t.ano}`}>Editar turma</Link>}</div>
      {t.estudantes.length ? <ol className="estudantes">{t.estudantes.map((e) => <li key={e.id}><Link href={`/painel/alunos/${e.id}`}>{e.nome}</Link></li>)}</ol>
        : <p className="vazio">Nenhum estudante nesta turma.</p>}</>
  )
}
