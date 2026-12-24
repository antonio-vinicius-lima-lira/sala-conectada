'use client'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent, type ReactNode } from 'react'

export async function enviar(url: string, metodo: string, dados: unknown) {
  const r = await fetch(url, { method: metodo, headers: { 'content-type': 'application/json' }, body: JSON.stringify(dados) })
    .catch(() => null)
  if (!r) return 'Sem conexão. Tente de novo.'
  if (r.ok) return null
  return (await r.json().catch(() => null))?.erro ?? 'Não deu certo. Tente de novo.'
}

interface Props {
  url: string; botao: string; children?: ReactNode
  metodo?: 'POST' | 'PATCH' | 'PUT'; sucesso?: string; irPara?: string; className?: string
}

/** Envia os campos como JSON. Campo com nome terminado em [] vira lista. */
export function Formulario({ url, botao, children, metodo = 'POST', sucesso = 'Salvo', irPara, className = '' }: Props) {
  const router = useRouter()
  const [estado, setEstado] = useState<{ enviando?: boolean; erro?: string; ok?: boolean }>({})
  async function aoEnviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const dados: Record<string, unknown> = {}
    for (const [k, v] of new FormData(form)) {
      if (k.endsWith('[]')) ((dados[k.slice(0, -2)] ??= []) as unknown[]).push(v)
      else dados[k] = v
    }
    setEstado({ enviando: true })
    const erro = await enviar(url, metodo, dados)
    if (erro) return setEstado({ erro })
    setEstado({ ok: true })
    if (irPara) router.push(irPara)
    else if (metodo === 'POST') form.reset()
    router.refresh()
  }
  return (
    <form onSubmit={aoEnviar} className={`form ${className}`}>
      {children}
      <button disabled={estado.enviando}>{estado.enviando ? 'Enviando…' : botao}</button>
      <p role="status" className={estado.erro ? 'erro' : 'ok'}>{estado.erro ?? (estado.ok ? sucesso : '')}</p>
    </form>
  )
}

export function Acao({ url, dados = {}, metodo = 'POST', irPara, children, className = 'leve' }:
  { url: string; dados?: object; metodo?: string; irPara?: string; children: ReactNode; className?: string }) {
  const router = useRouter()
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  return (
    <span className="acao">
      <button type="button" className={className} disabled={enviando} onClick={async () => {
        setEnviando(true)
        const e = await enviar(url, metodo, dados)
        setEnviando(false); setErro(e)
        if (e) return
        if (irPara) router.push(irPara)
        router.refresh()
      }}>{children}</button>
      {erro && <span role="alert" className="erro">{erro}</span>}
    </span>
  )
}
