import type { InputHTMLAttributes, ReactNode } from 'react'

export function Campo({ rotulo, children, ...p }: { rotulo: string; children?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  return <label className="campo"><span>{rotulo}</span>{children ?? <input required {...p} />}</label>
}
export const data = (d: string | Date) => typeof d === 'string'
  ? d.split('-').reverse().join('/')
  : d.toLocaleDateString('pt-BR', { timeZone: 'America/Fortaleza' })
export const num = (n: number, casas = 1) => n.toLocaleString('pt-BR', { maximumFractionDigits: casas })

/** "2 matérias, 1 aula e 3 atividades", só com o que existe. */
export function someJunto(n: { materias: number; aulas: number; atividades: number; entregas: number; mensagens: number }, comMaterias = false) {
  const p = (q: number, um: string, varios: string) => q ? [`${q} ${q === 1 ? um : varios}`] : []
  const itens = [...comMaterias ? p(n.materias, 'matéria', 'matérias') : ['a matéria'], ...p(n.aulas, 'aula com chamada', 'aulas com chamada'), ...p(n.atividades, 'atividade', 'atividades'),
    ...p(n.entregas, 'entrega com a nota', 'entregas com as notas'), ...p(n.mensagens, 'mensagem do chat', 'mensagens do chat')]
  return new Intl.ListFormat('pt-BR').format(itens)
}
