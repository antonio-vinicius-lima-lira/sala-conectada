import Link from 'next/link'
import { Campo } from '../../components/Campo.tsx'
import { Formulario } from '../../components/Formulario.tsx'
import { aCorrigir, fichaDoAluno, listarProfessores, listarTurmas } from '../../lib/sala.ts'
import { Ficha } from '../../components/Ficha.tsx'
import { exigir } from '../../lib/web.ts'

export const metadata = { title: 'Turmas' }

export default async function Painel() {
  const s = await exigir()
  const [turmas, correcao, professores] = await Promise.all([
    listarTurmas(s), s.papel === 'professor' || s.papel === 'gestor' ? aCorrigir(s) : [], s.papel === 'gestor' ? listarProfessores(s) : [],
  ])
  const gestor = s.papel === 'gestor'
  const escola = gestor || s.papel === 'secretaria'
  const minha = s.papel === 'aluno' && turmas.length ? await fichaDoAluno(s, s.usuarioId) : null
  return (
    <>
      <div className="cabeca"><h1>{escola ? 'Turmas da escola' : s.papel === 'aluno' ? `Olá, ${s.nome.split(' ')[0]}` : 'Minhas turmas'}</h1>
        {gestor && <p>Plano {s.plano}: {turmas.length}{s.limite ? ` de ${s.limite}` : ''} turmas</p>}</div>
      <div className={gestor || correcao.length ? 'colunas' : ''}>
        <section>
          {minha ? <Ficha d={minha} /> : turmas.length ? <div className="turmas">{turmas.map((t) => (
            <Link key={t.id} href={`/painel/turmas/${t.id}`}><h2>{t.disciplina}</h2><span>{t.nome}, {t.ano}</span>
              <small>{t.professor} · {t.alunos} {t.alunos === 1 ? 'aluno' : 'alunos'}</small></Link>))}</div>
            : <p className="vazio">{gestor ? 'Nenhuma turma ainda. Importe uma planilha ou crie a primeira.' : 'Você ainda não está em nenhuma turma. Fale com a gestão da escola.'}</p>}
        </section>
        <div>{correcao.length > 0 && <aside><h2>Para corrigir</h2><ul className="pilha">{correcao.map((a) => (
          <li key={a.id}><Link href={`/painel/atividades/${a.id}`}>{a.titulo}</Link><br /><small>{a.turma}, {a.n} {a.n === 1 ? 'entrega' : 'entregas'}</small></li>))}</ul></aside>}
        {gestor && <aside><h2>Nova turma</h2>
          <Formulario url="/api/turmas" botao="Criar turma" sucesso="Turma criada">
            <Campo rotulo="Turma" name="nome" placeholder="1º ano A" /><Campo rotulo="Disciplina" name="disciplina" />
            <Campo rotulo="Ano letivo" name="ano" type="number" defaultValue={new Date().getFullYear()} />
            <Campo rotulo="Professor"><select name="professor" required>{professores.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Campo>
          </Formulario><p><Link href="/painel/importar">Importar turmas de uma planilha</Link></p></aside>}</div>
      </div>
    </>
  )
}
