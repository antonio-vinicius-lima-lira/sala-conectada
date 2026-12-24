import Link from 'next/link'
import { Apagar } from '../../../../components/Apagar.tsx'
import { Campo, data, num } from '../../../../components/Campo.tsx'
import { Formulario } from '../../../../components/Formulario.tsx'
import { ENSINAM } from '../../../../lib/config.ts'
import { buscarAtividade, listarEntregas } from '../../../../lib/sala.ts'
import { exigir, ou404 } from '../../../../lib/web.ts'

export const metadata = { title: 'Atividade' }

export default async function Atividade({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigir()
  const { id } = await params
  const a = await ou404(buscarAtividade(s, id))
  const entregas = await listarEntregas(s, id)
  const minha = s.papel === 'aluno' ? entregas[0] : null
  const docente = a.professorId === s.usuarioId && ENSINAM.includes(s.papel)
  const feitas = entregas.filter((e) => e.resposta !== null).length
  return (
    <>
      <div><p><Link href={`/painel/turmas/${a.turmaId}`}>{a.turma}</Link></p><h1>{a.titulo}</h1><p>Até {data(a.prazo)}, vale {num(a.valor)} pontos</p></div>
      <p className="enunciado">{a.descricao}</p>
      {docente && <details className="editar"><summary>Editar ou apagar atividade</summary>
        <Formulario url={`/api/atividades/${id}`} metodo="PATCH" botao="Salvar">
          <Campo rotulo="Título" name="titulo" defaultValue={a.titulo} /><Campo rotulo="O que fazer"><textarea name="descricao" rows={4} required defaultValue={a.descricao} /></Campo>
          <Campo rotulo="Prazo" name="prazo" type="date" defaultValue={a.prazo} /><Campo rotulo="Valor" name="valor" type="number" min="0.5" step="0.5" defaultValue={a.valor} />
        </Formulario>
        <Apagar url={`/api/atividades/${id}`} botao="Apagar atividade" nome={a.titulo} irPara={`/painel/turmas/${a.turmaId}`} digitar={feitas ? 'APAGAR' : undefined}
          aviso={`Apaga a atividade${feitas ? ` e ${feitas} ${feitas === 1 ? 'entrega com a nota' : 'entregas com as notas'}` : ''}. Não dá para desfazer.`} /></details>}
      {minha && (minha.nota !== null || a.vencida
        ? <section className="resposta"><h2>{minha.nota !== null ? `Nota ${num(minha.nota)} de ${num(a.valor)}` : minha.resposta ? 'Entregue, aguardando correção' : 'Prazo encerrado sem entrega'}</h2>
          {minha.devolutiva && <p><strong>Comentário:</strong> {minha.devolutiva}</p>}{minha.resposta && <blockquote>{minha.resposta}</blockquote>}</section>
        : <Formulario url={`/api/atividades/${id}/entrega`} metodo="PUT" botao={minha.resposta ? 'Reenviar resposta' : 'Entregar'} sucesso="Resposta entregue">
          <Campo rotulo="Sua resposta"><textarea name="resposta" rows={9} required defaultValue={minha.resposta ?? ''} /></Campo>
          <small>Você pode reenviar até o prazo, enquanto o professor não corrigir.</small></Formulario>)}
      {!minha && <section className="pilha"><h2>Entregas</h2>{entregas.map((e) => (
        <article key={e.alunoId} className="resposta">
          <div className="cabeca"><h3>{e.aluno}</h3><span className={`etiqueta ${e.nota !== null ? 'boa' : ''}`}>{e.nota !== null ? `Nota ${num(e.nota)}` : e.resposta ? `Entregue em ${data(e.enviada_em!)}` : 'Sem entrega'}</span></div>
          {e.resposta && <><blockquote>{e.resposta}</blockquote>
            {docente && <Formulario className="linha" url={`/api/atividades/${id}/notas`} metodo="PUT" botao={e.nota !== null ? 'Atualizar nota' : 'Dar nota'} sucesso="Nota salva">
              <input type="hidden" name="aluno" value={e.alunoId} />
              <Campo rotulo="Nota" name="nota" type="number" min={0} max={a.valor} step="0.1" defaultValue={e.nota ?? ''} />
              <Campo rotulo="Comentário"><input name="devolutiva" defaultValue={e.devolutiva ?? ''} /></Campo></Formulario>}</>}
        </article>))}</section>}
    </>
  )
}
