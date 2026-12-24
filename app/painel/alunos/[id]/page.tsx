import Link from 'next/link'
import { Campo } from '../../../../components/Campo.tsx'
import { Ficha } from '../../../../components/Ficha.tsx'
import { Formulario } from '../../../../components/Formulario.tsx'
import { CADASTRO, EQUIPE } from '../../../../lib/config.ts'
import { fichaDoAluno } from '../../../../lib/sala.ts'
import { exigir, ou404 } from '../../../../lib/web.ts'

export const metadata = { title: 'Ficha do aluno' }

export default async function PaginaAluno({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigir(...EQUIPE)
  const { id } = await params
  const d = await ou404(fichaDoAluno(s, id))
  return <><div><p><Link href="/painel/acompanhar">Notas e faltas</Link></p><h1>{d.nome}</h1>{s.papel === 'professor' && <p>Aqui aparecem só as disciplinas que você dá.</p>}</div>
    {s.papel === CADASTRO && <details className="editar"><summary>Corrigir nome</summary><Formulario url={`/api/alunos/${id}`} metodo="PATCH" botao="Salvar"><Campo rotulo="Nome completo" name="nome" maxLength={120} defaultValue={d.nome} /></Formulario></details>}
    <Ficha d={d} /></>
}
