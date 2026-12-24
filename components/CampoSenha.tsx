'use client'
import { useState, type InputHTMLAttributes } from 'react'

export function CampoSenha({ rotulo, dica, ...p }: { rotulo: string; dica?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const [visivel, setVisivel] = useState(false)
  return (
    <div className="campo">
      <label className="campo"><span>{rotulo}</span><input required maxLength={200} {...p} type={visivel ? 'text' : 'password'} /></label>
      {dica && <small>{dica}</small>}
      <label className="marcar"><input type="checkbox" checked={visivel} onChange={(e) => setVisivel(e.target.checked)} />Mostrar senha</label>
    </div>
  )
}
