'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { enviar } from './Formulario.tsx'

interface Props { url: string; dados?: object; botao: string; nome: string; aviso: string; irPara?: string; digitar?: string }

/** Pede confirmação dizendo o que some. Com `digitar`, a pessoa precisa escrever o nome antes. */
export function Apagar({ url, dados = {}, botao, nome, aviso, irPara, digitar }: Props) {
  const router = useRouter()
  const [r, setR] = useState<{ aberto?: boolean; enviando?: boolean; erro?: string }>({})
  const [escrito, setEscrito] = useState('')
  async function apagar() {
    setR({ aberto: true, enviando: true })
    const erro = await enviar(url, 'DELETE', dados)
    if (erro) return setR({ erro })
    if (irPara) return router.replace(irPara)
    setR({}); router.refresh()
  }
  if (!r.aberto) return <span className="acao"><button type="button" className="leve perigo" aria-label={`${botao}: ${nome}`} onClick={() => { setEscrito(''); setR({ aberto: true }) }}>{botao}</button>
    {r.erro && <span role="alert" className="erro">{r.erro}</span>}</span>
  return (
    <div role="group" aria-label={`${botao}: ${nome}`} className="confirmar"><p>{aviso}</p>
      {digitar && <label className="campo"><span>Para confirmar, escreva {digitar}</span><input autoFocus autoComplete="off" value={escrito} onChange={(e) => setEscrito(e.target.value)} /></label>}
      <span className="acao"><button type="button" className="perigo" autoFocus={!digitar} disabled={r.enviando || (!!digitar && escrito.trim() !== digitar)} onClick={apagar}>{r.enviando ? 'Aguarde…' : 'Confirmar'}</button>
        <button type="button" className="leve" disabled={r.enviando} onClick={() => setR({})}>Cancelar</button></span></div>
  )
}
