'use client'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ACEITOS, LIMITE, LIMITE_MB } from '../lib/arquivos.ts'

export function Enviar({ turma }: { turma: string }) {
  const router = useRouter()
  const form = useRef<HTMLFormElement>(null)
  const [estado, setEstado] = useState<{ enviando?: boolean; erro?: string; ok?: boolean }>({})
  async function aoEnviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const arquivo = f.get('arquivo') as File
    const tem = arquivo.size > 0 || arquivo.name !== ''
    if (arquivo.size > LIMITE) return setEstado({ erro: `O arquivo passa de ${LIMITE_MB} MB` })
    setEstado({ enviando: true })
    const r = await fetch(`/api/turmas/${turma}/mensagens`, {
      method: 'POST', body: tem ? arquivo : '',
      headers: { 'content-type': 'application/octet-stream', 'x-mensagem': encodeURIComponent(JSON.stringify({ texto: f.get('texto'), arquivo: tem ? arquivo.name : null })) },
    }).catch(() => null)
    if (!r?.ok) return setEstado({ erro: r ? ((await r.json().catch(() => null))?.erro ?? 'Não deu certo. Tente de novo.') : 'Sem conexão. Tente de novo.' })
    form.current?.reset()
    setEstado({ ok: true })
    router.refresh()
  }
  return (
    <form ref={form} onSubmit={aoEnviar} className="form">
      <label className="campo"><span>Mensagem</span><textarea name="texto" rows={3} maxLength={1000} placeholder="Ex.: Lista 3, para quinta-feira" /></label>
      <label className="campo"><span>Arquivo PDF, Word ou Excel</span><input type="file" name="arquivo" accept={ACEITOS} /><small>Até {LIMITE_MB} MB.</small></label>
      <button disabled={estado.enviando}>{estado.enviando ? 'Enviando…' : 'Enviar para a turma'}</button>
      <p role="status" className={estado.erro ? 'erro' : 'ok'}>{estado.erro ?? (estado.ok ? 'Enviado' : '')}</p>
    </form>
  )
}

/** Busca mensagens novas ao voltar para a aba e a cada minuto, só com a aba visível. */
export function Atualizar() {
  const router = useRouter()
  useEffect(() => {
    const ver = () => { if (document.visibilityState === 'visible') router.refresh() }
    document.addEventListener('visibilitychange', ver)
    const t = setInterval(ver, 60_000)
    return () => { document.removeEventListener('visibilitychange', ver); clearInterval(t) }
  }, [router])
  return null
}
