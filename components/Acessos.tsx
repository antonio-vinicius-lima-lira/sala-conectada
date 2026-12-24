'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { Acesso } from '../lib/contas.ts'

async function pedir<T>(url: string, dados: object): Promise<{ ok?: T; erro?: string }> {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(dados) }).catch(() => null)
  const corpo = await r?.json().catch(() => null)
  return r?.ok ? { ok: corpo } : { erro: corpo?.erro ?? 'Sem conexão. Tente de novo.' }
}

export function GerarAcessos({ turma, alunos }: { turma: string; alunos: string[] }) {
  const router = useRouter()
  const [acessos, setAcessos] = useState<Acesso[]>([])
  const [estado, setEstado] = useState<{ erro?: string; enviando?: boolean }>({})
  async function gerar() {
    setEstado({ enviando: true })
    const r = await pedir<Acesso[]>('/api/acessos', { alunos })
    setEstado({ erro: r.erro })
    if (r.ok) { setAcessos(r.ok); router.refresh() }
  }
  if (acessos.length) return (
    <section className="pilha bilhetes">
      <div className="aviso naoimprime"><p><strong>Imprima agora.</strong> Por segurança, as senhas não aparecem de novo depois que você sair desta página.</p>
        <button type="button" onClick={() => print()}>Imprimir {acessos.length} bilhetes</button></div>
      <ul>{acessos.map((a) => <li key={a.login}><strong>{a.nome}</strong><span>Turma {turma}</span><span>Login: <code>{a.login}</code></span><span>Senha: <code>{a.senha}</code></span></li>)}</ul>
    </section>
  )
  if (!alunos.length) return null
  return <div className="acao"><button type="button" disabled={estado.enviando} onClick={gerar}>{estado.enviando ? 'Criando contas…' : `Criar ${alunos.length} ${alunos.length === 1 ? 'conta' : 'contas'}`}</button>
    {estado.erro && <span role="alert" className="erro">{estado.erro}</span>}</div>
}

export function NovaSenha({ id }: { id: string }) {
  const [r, setR] = useState<{ ok?: Acesso; erro?: string }>({})
  if (r.ok) return <span role="status">Senha nova: <code>{r.ok.senha}</code></span>
  return <span className="acao"><button type="button" className="leve" onClick={async () => setR(await pedir<Acesso>(`/api/usuarios/${id}/senha`, {}))}>Nova senha</button>{r.erro && <span role="alert" className="erro">{r.erro}</span>}</span>
}
