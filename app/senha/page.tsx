import Link from 'next/link'
import { redirect } from 'next/navigation'
import { CampoSenha } from '../../components/CampoSenha.tsx'
import { Acao, Formulario } from '../../components/Formulario.tsx'
import { app } from '../../lib/config.ts'
import { listarAparelhos } from '../../lib/contas.ts'
import { lerCookie, sessaoAtual } from '../../lib/web.ts'

export const metadata = { title: 'Minha senha' }

const quando = (d: Date) => new Date(d).toLocaleString('pt-BR', { timeZone: 'America/Fortaleza', dateStyle: 'short', timeStyle: 'short' })

export default async function Senha() {
  const s = await sessaoAtual()
  if (!s) redirect('/entrar')
  const aparelhos = s.trocarSenha || s.demo ? [] : await listarAparelhos(s, (await lerCookie())!)
  return (
    <main className="porta">
      <span className="marca">{app.nome}</span>
      <h1>{s.trocarSenha ? 'Crie a sua senha' : 'Trocar minha senha'}</h1>
      <p>{s.trocarSenha ? `Olá, ${s.nome.split(' ')[0]}. A senha que você recebeu vale só para o primeiro acesso. Escolha uma que só você saiba.` : 'Ao trocar, os outros aparelhos conectados saem da conta.'}</p>
      <Formulario url="/api/senha" metodo="PUT" botao="Salvar senha" irPara="/painel" sucesso="Senha trocada">
        <CampoSenha rotulo={s.trocarSenha ? 'Senha que você recebeu' : 'Senha atual'} name="atual" autoComplete="current-password" />
        <CampoSenha rotulo="Senha nova" dica="10 caracteres ou mais. Três ou quatro palavras juntas funcionam bem." name="nova" minLength={10} autoComplete="new-password" />
      </Formulario>
      {aparelhos.length > 0 && <section className="pilha"><h2>Onde sua conta está aberta</h2>
        <ul className="lista">{aparelhos.map((a) => <li key={a.id}><div>{a.aparelho || 'Aparelho desconhecido'}<br /><small>Entrou em {quando(a.criada_em)}</small></div>{a.atual && <span className="etiqueta boa">Este aparelho</span>}</li>)}</ul>
        {aparelhos.length > 1 && <Acao url="/api/sair" metodo="DELETE">Sair dos outros aparelhos</Acao>}</section>}
      {s.trocarSenha ? <Acao url="/api/sair" irPara="/entrar">Sair</Acao> : <p><Link href="/painel">Voltar</Link></p>}
    </main>
  )
}
