'use client'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { Campo } from './Campo.tsx'

/** Mostra só as matérias da turma escolhida. O endereço guarda a escolha, então o botão voltar funciona. */
export function FiltroTurma({ turmas, atual }: { turmas: string[]; atual: string }) {
  const router = useRouter()
  const [mudando, iniciar] = useTransition()
  return (
    <div className="filtros" aria-busy={mudando}><Campo rotulo="Turma">
      <select value={atual} onChange={(e) => { const t = e.target.value; iniciar(() => router.push(t ? `/painel/materias?turma=${encodeURIComponent(t)}` : '/painel/materias')) }}>
        <option value="">Todas as turmas</option>{turmas.map((t) => <option key={t}>{t}</option>)}
      </select></Campo></div>
  )
}
