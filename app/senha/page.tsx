import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Campo } from '../../components/Campo.tsx'
import { Acao, Formulario } from '../../components/Formulario.tsx'
import { app } from '../../lib/config.ts'
import { sessaoAtual } from '../../lib/web.ts'

export const metadata = { title: 'Minha senha' }

export default async function Senha() {
  const s = await sessaoAtual()
  if (!s) redirect('/entrar')
  return (
    <main className="porta">
      <span className="marca">{app.nome}</span>
      <h1>{s.trocarSenha ? 'Crie a sua senha' : 'Trocar minha senha'}</h1>
      <p>{s.trocarSenha ? `Olá, ${s.nome.split(' ')[0]}. A senha que você recebeu vale só para o primeiro acesso. Escolha uma que só você saiba.` : 'Ao trocar, os outros aparelhos conectados saem da conta.'}</p>
      <Formulario url="/api/senha" metodo="PUT" botao="Salvar senha" irPara="/painel" sucesso="Senha trocada">
        <Campo rotulo={s.trocarSenha ? 'Senha que você recebeu' : 'Senha atual'} name="atual" type="password" autoComplete="current-password" />
        <Campo rotulo="Senha nova (8 caracteres ou mais)" name="nova" type="password" minLength={8} autoComplete="new-password" />
      </Formulario>
      {s.trocarSenha ? <Acao url="/api/sair" irPara="/entrar">Sair</Acao> : <p><Link href="/painel">Voltar</Link></p>}
    </main>
  )
}
