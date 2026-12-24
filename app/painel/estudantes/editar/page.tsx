import Link from 'next/link'
import { Apagar } from '../../../../components/Apagar.tsx'
import { Campo, someJunto } from '../../../../components/Campo.tsx'
import { Formulario } from '../../../../components/Formulario.tsx'
import { CADASTRO } from '../../../../lib/config.ts'
import { conteudo, estudantesDeFora } from '../../../../lib/editar.ts'
import { CURSOS } from '../../../../lib/materias.ts'
import { estudantesDaTurma, turmasPorCurso } from '../../../../lib/sala.ts'
import { exigir, ou404 } from '../../../../lib/web.ts'

export const metadata = { title: 'Editar turma' }

export default async function EditarTurma({ searchParams }: { searchParams: Promise<{ turma?: string; ano?: string }> }) {
  const s = await exigir(CADASTRO)
  const q = await searchParams
  const t = await ou404(estudantesDaTurma(s, String(q.turma ?? ''), Number(q.ano)))
  const qual = { turma: t.nome, ano: t.ano }
  const [fora, tem, turmas] = await Promise.all([estudantesDeFora(s, qual), conteudo(s, qual), turmasPorCurso(s)])
  const cursos = [...new Set([...CURSOS, ...turmas.map((x) => x.curso)])].filter(Boolean).sort((a, b) => a.localeCompare(b, 'pt-BR'))
  return (
    <><div><p><Link href={`/painel/estudantes?turma=${encodeURIComponent(t.nome)}&ano=${t.ano}`}>{t.nome}</Link></p><h1>Editar turma</h1></div>
      <div className="colunas"><section className="pilha"><h2>Estudantes</h2>
        <p><small>Quem sai deixa de ver a turma. Notas e faltas ficam guardadas e voltam se a pessoa voltar.</small></p>
        {t.estudantes.length ? <ul className="lista">{t.estudantes.map((e) => <li key={e.id}><div>{e.nome}</div>
          <Apagar url="/api/salas/alunos" dados={{ ...qual, aluno: e.id }} botao="Tirar da turma" nome={e.nome} aviso={`${e.nome} sai de todas as matérias desta turma.`} /></li>)}</ul> : <p className="vazio">Nenhum estudante nesta turma.</p>}</section>
        <div>
          <aside><h2>Dados da turma</h2><Formulario key={`${t.nome} ${t.ano}`} url="/api/salas" metodo="PATCH" botao="Salvar" irPara="/painel">
            <input type="hidden" name="turma" value={t.nome} /><input type="hidden" name="ano" value={t.ano} />
            <Campo rotulo="Nome da turma" name="nome" maxLength={60} defaultValue={t.nome} />
            <Campo rotulo="Curso"><select name="curso" defaultValue={t.curso}><option value="">Sem curso técnico</option>{cursos.map((c) => <option key={c}>{c}</option>)}</select></Campo>
            <Campo rotulo="Ano letivo" name="novoAno" type="number" min={2000} max={2100} defaultValue={t.ano} /></Formulario></aside>
          <aside><h2>Adicionar estudante</h2>{fora.length ? <Formulario url="/api/salas/alunos" botao="Adicionar" sucesso="Estudante adicionado">
            <input type="hidden" name="turma" value={t.nome} /><input type="hidden" name="ano" value={t.ano} />
            <Campo rotulo="Estudante"><select name="aluno">{fora.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}</select></Campo></Formulario> : <p>Todos os estudantes da escola já estão nesta turma.</p>}</aside>
          <aside><h2>Apagar turma</h2><Apagar url="/api/salas" dados={qual} botao="Apagar turma" nome={t.nome} digitar={t.nome} irPara="/painel"
            aviso={`Apaga ${someJunto(tem, true)}. As contas dos estudantes continuam. Não dá para desfazer.`} /></aside>
        </div></div></>
  )
}
