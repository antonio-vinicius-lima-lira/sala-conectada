import Link from 'next/link'
import type { ReactNode } from 'react'
import { Acao } from '../../components/Formulario.tsx'
import { app, CADASTRO, NOME_PAPEL } from '../../lib/config.ts'
import { exigir } from '../../lib/web.ts'

export default async function Painel({ children }: { children: ReactNode }) {
  const s = await exigir()
  const menu = app.menu.filter((m) => !m.papeis || m.papeis.includes(s.papel))
  return (
    <>
      <header className="topo">
        <Link href="/painel" className="marca">{app.nome}</Link>
        <nav>{menu.map((m) => <Link key={m.href} href={m.href}>{s.papel === 'aluno' ? 'Minha área' : m.rotulo}</Link>)}</nav>
        <div className="quem"><span>{s.nome}<small>{NOME_PAPEL[s.papel]}{s.papel === CADASTRO && ' e professor'} · {s.escola}</small></span>
          <Link href="/senha">Minha senha</Link>
          <Acao url="/api/sair" irPara="/entrar">Sair</Acao></div>
      </header>
      <main className="conteudo">{children}</main>
    </>
  )
}
