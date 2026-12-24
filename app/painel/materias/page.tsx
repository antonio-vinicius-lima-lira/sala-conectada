import Link from 'next/link'
import { Campo } from '../../../components/Campo.tsx'
import { Formulario } from '../../../components/Formulario.tsx'
import { EscolherTurma } from '../../../components/EscolherTurma.tsx'
import { FiltroTurma } from '../../../components/FiltroTurma.tsx'
import { CADASTRO, ENSINAM, EQUIPE } from '../../../lib/config.ts'
import { aCorrigir, listarProfessores, listarSalas, listarTurmas } from '../../../lib/sala.ts'
import { exigir } from '../../../lib/web.ts'

export const metadata = { title: 'Matérias' }

export default async function Materias({ searchParams }: { searchParams: Promise<{ turma?: string | string[] }> }) {
  const s = await exigir(...EQUIPE)
  const gestor = s.papel === 'gestor'
  const cadastra = s.papel === CADASTRO
  const [turmas, correcao, professores, salas] = await Promise.all([
    listarTurmas(s), ENSINAM.includes(s.papel) ? aCorrigir(s) : [], cadastra ? listarProfessores(s) : [], ENSINAM.includes(s.papel) ? listarSalas(s) : [],
  ])
  const nomes = [...new Set(turmas.map((t) => t.nome))]
  const pedida = (await searchParams).turma
  const atual = typeof pedida === 'string' && nomes.includes(pedida) ? pedida : ''
  const visiveis = atual ? turmas.filter((t) => t.nome === atual) : turmas
  const escola = gestor || cadastra
  return (
    <>
      <div className="cabeca"><h1>{escola ? 'Matérias da escola' : 'Minhas matérias'}</h1>
        {escola && <p>Plano {s.plano}: {turmas.length}{s.limite ? ` de ${s.limite}` : ''} matérias em turmas</p>}</div>
      <div className={cadastra || correcao.length || salas.length ? 'colunas' : ''}>
        <section className="pilha">
          {nomes.length > 1 && <FiltroTurma turmas={nomes} atual={atual} />}
          {turmas.length ? <div className="turmas">{visiveis.map((t) => (
            <Link key={t.id} href={`/painel/turmas/${t.id}`}><h2>{t.disciplina}</h2><span>{t.nome}, {t.ano}</span>
              <small>{t.professor} · {t.alunos} {t.alunos === 1 ? 'aluno' : 'alunos'}</small></Link>))}</div>
            : <p className="vazio">{cadastra ? 'Nenhuma matéria ainda. Importe uma planilha ou crie a primeira turma.' : gestor ? 'Nenhuma turma cadastrada ainda.' : 'Você ainda não dá nenhuma matéria. Adicione a primeira ao lado.'}</p>}
        </section>
        <div>{correcao.length > 0 && <aside><h2>Para corrigir</h2><ul className="pilha">{correcao.map((a) => (
          <li key={a.id}><Link href={`/painel/atividades/${a.id}`}>{a.titulo}</Link><br /><small>{a.turma}, {a.n} {a.n === 1 ? 'entrega' : 'entregas'}</small></li>))}</ul></aside>}
        {!cadastra && salas.length > 0 && <aside><h2>Adicionar matéria</h2>
          <Formulario url="/api/turmas/materia" botao="Adicionar" sucesso="Matéria adicionada, com os alunos da turma" irPara="/painel/materias">
            <EscolherTurma salas={salas} />
          </Formulario></aside>}
        {cadastra && <aside><h2>Adicionar turma ou matéria</h2>
          {professores.length ? <Formulario url="/api/turmas" botao="Adicionar" sucesso="Pronto. Se a turma já existia, os alunos entraram junto." irPara="/painel/materias">
            <EscolherTurma salas={salas} podeCriar />
            <Campo rotulo="Ano letivo" name="ano" type="number" defaultValue={new Date().getFullYear()} />
            <Campo rotulo="Professor"><select name="professor" required defaultValue={s.usuarioId}>{professores.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Campo>
          </Formulario> : <p>Primeiro crie a conta de um professor em <Link href="/painel/usuarios">Equipe</Link>.</p>}<p><Link href="/painel/importar">Importar turmas de uma planilha</Link></p></aside>}</div>
      </div>
    </>
  )
}
