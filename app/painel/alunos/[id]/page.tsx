import Link from 'next/link'
import { Ficha } from '../../../../components/Ficha.tsx'
import { EQUIPE } from '../../../../lib/config.ts'
import { fichaDoAluno } from '../../../../lib/sala.ts'
import { exigir, ou404 } from '../../../../lib/web.ts'

export const metadata = { title: 'Ficha do aluno' }

export default async function PaginaAluno({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigir(...EQUIPE)
  const d = await ou404(fichaDoAluno(s, (await params).id))
  return <><div><p><Link href="/painel/acompanhar">Notas e faltas</Link></p><h1>{d.nome}</h1>{s.papel === 'professor' && <p>Aqui aparecem só as disciplinas que você dá.</p>}</div><Ficha d={d} /></>
}
