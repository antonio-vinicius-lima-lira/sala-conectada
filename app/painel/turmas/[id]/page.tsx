import Link from 'next/link'
import { Apagar } from '../../../../components/Apagar.tsx'
import { Campo, data, num, someJunto } from '../../../../components/Campo.tsx'
import { Formulario } from '../../../../components/Formulario.tsx'
import { CADASTRO, ENSINAM } from '../../../../lib/config.ts'
import { consultar } from '../../../../lib/db.ts'
import { conteudo, vazia } from '../../../../lib/editar.ts'
import { alunosForaDaTurma, boletim, buscarTurma, listarAtividades, listarAulas, listarProfessores } from '../../../../lib/sala.ts'
import { exigir, ou404 } from '../../../../lib/web.ts'

export const metadata = { title: 'Turma' }

export default async function Turma({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigir()
  const { id } = await params
  const t = await ou404(buscarTurma(s, id))
  const [notas, aulas, atividades, fora, [{ hoje }], tem, professores] = await Promise.all([
    boletim(s, id), listarAulas(s, id), listarAtividades(s, id), s.papel === CADASTRO ? alunosForaDaTurma(s, id) : [], consultar('select hoje() hoje'), conteudo(s, { id }), s.papel === CADASTRO ? listarProfessores(s) : []])
  const professor = t.professorId === s.usuarioId && ENSINAM.includes(s.papel); const aluno = s.papel === 'aluno'; const cadastra = s.papel === CADASTRO; const eu = notas[0]
  const edicao = (cadastra || vazia(tem)) && <aside><h2>{cadastra ? 'Editar matéria' : 'Adicionou por engano?'}</h2>
    {cadastra && <Formulario url={`/api/turmas/${id}`} metodo="PATCH" botao="Salvar">
      <Campo rotulo="Nome da matéria" name="disciplina" maxLength={80} defaultValue={t.disciplina} />
      <Campo rotulo="Professor"><select name="professor" defaultValue={t.professorId}>
        {!professores.some((p) => p.id === t.professorId) && <option value={t.professorId}>{t.professor} (sem acesso)</option>}
        {professores.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Campo></Formulario>}
    <Apagar url={`/api/turmas/${id}`} botao="Apagar matéria" nome={t.disciplina} irPara="/painel/materias" digitar={vazia(tem) ? undefined : t.disciplina}
      aviso={`Apaga ${someJunto(tem)}. As contas dos estudantes continuam. Não dá para desfazer.`} /></aside>
  return (
    <>
      <div><p><Link href="/painel/materias">Matérias</Link></p><h1>{t.disciplina}</h1><p>{t.nome}, {t.ano}. {t.professor}</p>
        {(professor || aluno) && <p className="entrada"><Link className="botao" href={`/painel/turmas/${id}/chat`}>Chat da turma</Link></p>}</div>
      {aluno && eu && <dl className="numeros"><div><dd>{eu.media === null ? '–' : num(eu.media)}</dd><dt>Minha média, de 0 a 10</dt></div>
        <div><dd>{eu.frequencia === null ? '–' : `${eu.frequencia}%`}</dd><dt>Minha frequência</dt></div><div><dd>{eu.faltas}</dd><dt>Minhas faltas</dt></div></dl>}
      <div className={professor || s.papel === CADASTRO ? 'colunas' : 'pilha'}>
        <div>
          <h2>Atividades</h2>
          {atividades.length ? <ul className="lista">{atividades.map((a) => (
            <li key={a.id}><div><Link href={`/painel/atividades/${a.id}`}>{a.titulo}</Link><br /><small>Até {data(a.prazo)}, vale {num(a.valor)}</small></div>
              {aluno ? <span className={`etiqueta ${a.nota !== null || a.entregue ? 'boa' : a.vencida ? 'ruim' : ''}`}>{a.nota !== null ? `Nota ${num(a.nota)}` : a.entregue ? 'Entregue' : a.vencida ? 'Não entregue' : 'Para entregar'}</span>
                : <span className="etiqueta">{a.entregas} de {notas.length} entregues, {a.corrigidas} corrigidas</span>}</li>))}</ul> : <p className="vazio">Nenhuma atividade criada.</p>}
          {!aluno && <><h2>Alunos</h2><div className="rolar"><table>
            <thead><tr><th>Aluno</th><th className="n">Média</th><th className="n">Faltas</th><th className="n">Frequência</th></tr></thead>
            <tbody>{notas.map((n) => <tr key={n.id}><td><Link href={`/painel/alunos/${n.id}`}>{n.nome}</Link></td><td className="n">{n.media === null ? '–' : num(n.media)}</td><td className="n">{n.faltas}</td>
              <td className="n">{n.frequencia === null ? '–' : <span className={`etiqueta ${n.frequencia < 75 ? 'ruim' : 'boa'}`}>{n.frequencia}%</span>}</td></tr>)}</tbody>
          </table></div><p><small>Frequência em destaque quando fica abaixo de 75%.</small></p></>}
          <h2>Aulas dadas</h2>
          {aulas.length ? <ul className="lista">{aulas.map((a) => <li key={a.id}><div>{a.conteudo}<br /><small>{data(a.data)}</small></div>
            {aluno ? a.presente !== null && <span className={`etiqueta ${a.presente ? 'boa' : 'ruim'}`}>{a.presente ? 'Presente' : 'Falta'}</span> : <span className="etiqueta">{a.presentes} de {a.total} presentes</span>}
              {professor && <Apagar url={`/api/aulas/${a.id}`} botao="Apagar" nome={`aula de ${data(a.data)}`} aviso={`Apaga a aula de ${data(a.data)} e a chamada desse dia. Não dá para desfazer.`} />}</li>)}</ul> : <p className="vazio">Nenhuma aula registrada.</p>}
        </div>
        {professor && <div>
          <aside><h2>Fazer chamada</h2>
            <Formulario url={`/api/turmas/${id}/aulas`} botao="Salvar chamada" sucesso="Chamada salva">
              <Campo rotulo="Data" name="data" type="date" defaultValue={hoje} max={hoje} />
              <Campo rotulo="Conteúdo da aula"><textarea name="conteudo" rows={2} required /></Campo>
              <fieldset><legend>Quem está presente</legend>{notas.map((n) => <label key={n.id} className="marcar"><input type="checkbox" name="presentes[]" value={n.id} defaultChecked />{n.nome}</label>)}</fieldset>
            </Formulario></aside>
          <aside><h2>Nova atividade</h2>
            <Formulario url={`/api/turmas/${id}/atividades`} botao="Criar atividade" sucesso="Atividade criada">
              <Campo rotulo="Título" name="titulo" /><Campo rotulo="O que fazer"><textarea name="descricao" rows={4} required /></Campo>
              <Campo rotulo="Prazo" name="prazo" type="date" min={hoje} /><Campo rotulo="Valor" name="valor" type="number" min="0.5" step="0.5" defaultValue={10} />
            </Formulario></aside>{edicao}</div>}
        {cadastra && !professor && <div><aside><h2>Matricular aluno</h2>
          {fora.length ? <Formulario url={`/api/turmas/${id}/alunos`} botao="Matricular" sucesso="Aluno matriculado">
            <Campo rotulo="Aluno"><select name="aluno">{fora.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}</select></Campo>
          </Formulario> : <p>Todos os alunos da escola já estão nesta turma.</p>}</aside>{edicao}</div>}
      </div>
    </>
  )
}
