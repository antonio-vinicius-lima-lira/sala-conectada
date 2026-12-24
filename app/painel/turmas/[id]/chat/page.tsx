import Link from 'next/link'
import { Atualizar, Enviar } from '../../../../../components/Chat.tsx'
import { num } from '../../../../../components/Campo.tsx'
import { Acao } from '../../../../../components/Formulario.tsx'
import { TIPOS } from '../../../../../lib/arquivos.ts'
import { abrirChat, listarMensagens } from '../../../../../lib/chat.ts'
import { exigir, ou404 } from '../../../../../lib/web.ts'

export const metadata = { title: 'Chat da turma' }

const quando = (d: Date) => new Date(d).toLocaleString('pt-BR', { timeZone: 'America/Fortaleza', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
const peso = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${num(n / 1024 / 1024)} MB`)

export default async function Chat({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigir()
  const { id } = await params
  const t = await ou404(abrirChat(s, id))
  const mensagens = await listarMensagens(s, id)
  return (
    <>
      <div><p><Link href={`/painel/turmas/${id}`}>{t.disciplina}</Link></p><h1>Chat da turma</h1>
        <p>{t.nome}, {t.ano}. {t.escreve ? `Só você escreve. ${t.alunos} ${t.alunos === 1 ? 'aluno vê' : 'alunos veem'}.` : `Só ${t.professor} escreve aqui.`}</p></div>
      <Atualizar />
      <div className={t.escreve ? 'colunas' : 'pilha'}>
        <section aria-label="Mensagens">
          {mensagens.length ? <ul className="chat">{mensagens.map((m) => (
            <li key={m.id}><p><strong>{t.professor}</strong> <small>{quando(m.criada_em)}</small></p>
              {m.texto && <p className="enunciado">{m.texto}</p>}
              {m.arquivo && m.tipo && <a className="anexo" href={`/api/mensagens/${m.id}`} target={m.tipo === 'pdf' ? '_blank' : undefined}>
                <span className={`selo ${m.tipo}`}>{TIPOS[m.tipo].nome}</span><span>{m.arquivo}<small>{peso(m.tamanho!)}, {m.tipo === 'pdf' ? 'abrir' : 'baixar e abrir'}</small></span></a>}
              {t.escreve && <Acao url={`/api/mensagens/${m.id}`} metodo="DELETE">Apagar</Acao>}</li>))}</ul>
            : <p className="vazio">{t.escreve ? 'Nenhuma mensagem ainda. Envie a primeira atividade.' : 'O professor ainda não enviou nada.'}</p>}
        </section>
        {t.escreve && <aside><h2>Nova mensagem</h2><Enviar turma={id} />
          {process.env.DEMO === '1' && <p><small>Este site é uma demonstração pública: o que for enviado some em 24 horas. Não envie dados de pessoas reais.</small></p>}</aside>}
      </div>
    </>
  )
}
