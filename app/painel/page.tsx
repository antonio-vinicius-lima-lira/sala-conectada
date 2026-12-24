import Link from 'next/link'
import { Ficha } from '../../components/Ficha.tsx'
import { Acao } from '../../components/Formulario.tsx'
import { CADASTRO } from '../../lib/config.ts'
import { temCadastro } from '../../lib/contas.ts'
import { fichaDoAluno, listarTurmas, turmasPorCurso } from '../../lib/sala.ts'
import { exigir } from '../../lib/web.ts'

export const metadata = { title: 'Turmas' }

export default async function Painel() {
  const s = await exigir()
  if (s.papel === 'aluno') {
    const tem = (await listarTurmas(s)).length > 0
    return <><h1>Olá, {s.nome.split(' ')[0]}</h1>{tem ? <Ficha d={await fichaDoAluno(s, s.usuarioId)} /> : <p className="vazio">Você ainda não está em nenhuma turma. Fale com o administrativo da escola.</p>}</>
  }
  const [turmas, pronto] = await Promise.all([turmasPorCurso(s), s.papel === 'gestor' ? temCadastro(s) : true])
  const cursos = [...new Set(turmas.map((t) => t.curso))]
  return (
    <>
      <h1>{s.papel === 'professor' ? 'Minhas turmas' : 'Turmas da escola'}</h1>
      {!pronto && <div className="aviso"><p><strong>Quem vai cadastrar professores, turmas e alunos?</strong> O gestor só acompanha. Se você faz tudo na escola, sua conta pode ser de administrativo e professor.</p>
        <span className="acao"><Acao url="/api/usuarios/assumir" irPara="/painel" className="">Sou administrativo e professor</Acao><Link className="botao leve" href="/painel/usuarios">Criar conta para outra pessoa</Link></span></div>}
      {cursos.map((c) => (
        <section key={c} className="pilha"><h2>{c || 'Sem curso técnico'}</h2>
          <div className="turmas">{turmas.filter((t) => t.curso === c).map((t) => (
            <Link key={`${t.nome} ${t.ano}`} href={`/painel/estudantes?turma=${encodeURIComponent(t.nome)}&ano=${t.ano}`}><h3>{t.nome}</h3>
              <span>{t.alunos} {t.alunos === 1 ? 'estudante' : 'estudantes'}</span><small>{t.ano}</small></Link>))}</div></section>))}
      {!turmas.length && pronto && <p className="vazio">{s.papel === CADASTRO ? <>Nenhuma turma ainda. <Link href="/painel/importar">Importe uma planilha</Link> ou <Link href="/painel/materias">crie a primeira</Link>.</> : s.papel === 'professor' ? <>Você ainda não dá aula em nenhuma turma. <Link href="/painel/materias">Adicione uma matéria</Link>.</> : 'Nenhuma turma cadastrada ainda.'}</p>}
    </>
  )
}
