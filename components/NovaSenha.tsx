'use client'
import { useState } from 'react'

/** A confirmação evita que um clique errado derrube a senha de alguém. */
export function NovaSenha({ id, nome }: { id: string; nome: string }) {
  const [r, setR] = useState<{ confirmar?: boolean; enviando?: boolean; senha?: string; erro?: string }>({})
  async function gerar() {
    setR({ confirmar: true, enviando: true })
    const res = await fetch(`/api/usuarios/${id}/senha`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).catch(() => null)
    const corpo = await res?.json().catch(() => null)
    setR(res?.ok ? { senha: corpo.senha } : { erro: corpo?.erro ?? 'Sem conexão. Tente de novo.' })
  }
  if (r.senha) return <p role="status">Senha nova: <code>{r.senha}</code><br /><small>Anote agora, ela não aparece de novo. {nome} vai criar a própria senha ao entrar.</small></p>
  if (r.confirmar) return (
    <div role="group" aria-label={`Gerar senha nova para ${nome}`}><p><small>A senha atual de {nome} deixa de valer.</small></p>
      <span className="acao"><button type="button" autoFocus disabled={r.enviando} onClick={gerar}>{r.enviando ? 'Gerando…' : 'Confirmar'}</button>
        <button type="button" className="leve" disabled={r.enviando} onClick={() => setR({})}>Cancelar</button></span></div>
  )
  return <span className="acao"><button type="button" className="leve" onClick={() => setR({ confirmar: true })}>Gerar senha nova</button>
    {r.erro && <span role="alert" className="erro">{r.erro}</span>}</span>
}
