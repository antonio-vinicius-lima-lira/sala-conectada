import type { InputHTMLAttributes, ReactNode } from 'react'

export function Campo({ rotulo, children, ...p }: { rotulo: string; children?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  return <label className="campo"><span>{rotulo}</span>{children ?? <input required {...p} />}</label>
}
export const data = (d: string | Date) => typeof d === 'string'
  ? d.split('-').reverse().join('/')
  : d.toLocaleDateString('pt-BR', { timeZone: 'America/Fortaleza' })
export const num = (n: number, casas = 1) => n.toLocaleString('pt-BR', { maximumFractionDigits: casas })
