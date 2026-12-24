import Link from 'next/link'
import { Campo } from '../../components/Campo.tsx'
import { Formulario } from '../../components/Formulario.tsx'
import { app } from '../../lib/config.ts'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Criar conta da escola' }

export default function Cadastro() {
  return (
    <main className="porta">
      <Link href="/" className="marca">{app.nome}</Link>
      <h1>Criar conta da escola</h1>
      {process.env.DEMO === '1' && <p className="exemplo">Este site é uma demonstração. Não cadastre nomes nem dados de pessoas reais.</p>}
      <Formulario url="/api/escolas" botao="Criar conta" irPara="/painel" sucesso="Abrindo…">
        <Campo rotulo="Nome da escola" name="escola" />
        <Campo rotulo="Seu nome" name="nome" autoComplete="name" />
        <Campo rotulo="E-mail" name="email" type="email" autoComplete="username" />
        <Campo rotulo="Senha (8 caracteres ou mais)" name="senha" type="password" minLength={8} autoComplete="new-password" />
      </Formulario>
      <p>Já tem conta? <Link href="/entrar">Entrar</Link></p>
    </main>
  )
}
