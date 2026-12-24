import Link from 'next/link'
import { Campo } from '../../components/Campo.tsx'
import { Formulario } from '../../components/Formulario.tsx'
import { EscolherTurma } from '../../components/EscolherTurma.tsx'
import { FiltroTurma } from '../../components/FiltroTurma.tsx'
import { aCorrigir, fichaDoAluno, listarProfessores, listarSalas, listarTurmas } from '../../lib/sala.ts'
import { Ficha } from '../../components/Ficha.tsx'
import { exigir } from '../../lib/web.ts'

export const metadata = { title: 'Turmas' }

export default async function Painel({ searchParams }: { searchParams: Promise<{ turma?: string | string[] }> }) {
  const s = await exigir()
  const gestor = s.papel === 'gestor'
  const [turmas, correcao, professores, salas] = await Promise.all([
    listarTurmas(s), s.papel === 'professor' || s.papel === 'gestor' ? aCorrigir(s) : [], s.papel === 'gestor' ? listarProfessores(s) : [], s.papel === 'professor' || gestor ? listarSalas(s) : [],
  ])
  const nomes = [...new Set(turmas.map((t) => t.nome))]
  const pedida = (await searchParams).turma
  const atual = typeof pedida === 'string' && nomes.includes(pedida) ? pedida : ''
  const visiveis = atual ? turmas.filter((t) => t.nome === atual) : turmas
  const escola = gestor || s.papel === 'secretaria'
  const minha = s.papel === 'aluno' && turmas.length ? await fichaDoAluno(s, s.usuarioId) : null
  return (
    <>
      <div className="cabeca"><h1>{escola ? 'Turmas da escola' : s.papel === 'aluno' ? `Olá, ${s.nome.split(' ')[0]}` : 'Minhas turmas'}</h1>
        {gestor && <p>Plano {s.plano}: {turmas.length}{s.limite ? ` de ${s.limite}` : ''} turmas</p>}</div>
      <div className={gestor || correcao.length || salas.length ? 'colunas' : ''}>
        <section className="pilha">
          {!minha && nomes.length > 1 && <FiltroTurma turmas={nomes} atual={atual} />}
          {minha ? <Ficha d={minha} /> : turmas.length ? <div className="turmas">{visiveis.map((t) => (
            <Link key={t.id} href={`/painel/turmas/${t.id}`}><h2>{t.disciplina}</h2><span>{t.nome}, {t.ano}</span>
              <small>{t.professor} · {t.alunos} {t.alunos === 1 ? 'aluno' : 'alunos'}</small></Link>))}</div>
            : <p className="vazio">{gestor ? 'Nenhuma turma ainda. Importe uma planilha ou crie a primeira.' : 'Você ainda não está em nenhuma turma. Fale com a gestão da escola.'}</p>}
        </section>
        <div>{correcao.length > 0 && <aside><h2>Para corrigir</h2><ul className="pilha">{correcao.map((a) => (
          <li key={a.id}><Link href={`/painel/atividades/${a.id}`}>{a.titulo}</Link><br /><small>{a.turma}, {a.n} {a.n === 1 ? 'entrega' : 'entregas'}</small></li>))}</ul></aside>}
        {!gestor && salas.length > 0 && <aside><h2>Adicionar matéria</h2>
          <Formulario url="/api/turmas/materia" botao="Adicionar" sucesso="Matéria adicionada, com os alunos da turma" irPara="/painel">
            <EscolherTurma salas={salas} />
          </Formulario></aside>}
        {gestor && <aside><h2>Adicionar turma ou matéria</h2>
          <Formulario url="/api/turmas" botao="Adicionar" sucesso="Pronto. Se a turma já existia, os alunos entraram junto." irPara="/painel">
            <EscolherTurma salas={salas} podeCriar />
            <Campo rotulo="Ano letivo" name="ano" type="number" defaultValue={new Date().getFullYear()} />
            <Campo rotulo="Professor"><select name="professor" required>{professores.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Campo>
          </Formulario><p><Link href="/painel/importar">Importar turmas de uma planilha</Link></p></aside>}</div>
      </div>
    </>
  )
}
