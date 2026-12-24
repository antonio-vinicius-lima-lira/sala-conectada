'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type ChangeEvent } from 'react'
import { agrupar, type TurmaLida } from '../lib/planilha.ts'

export function Importador({ professores, eu, ano: anoAtual }: { professores: { id: string; nome: string }[]; eu: string; ano: number }) {
  const router = useRouter()
  const [turmas, setTurmas] = useState<TurmaLida[]>([])
  const [professor, setProfessor] = useState((professores.find((p) => p.id === eu) ?? professores[0]).id)
  const [ano, setAno] = useState(anoAtual)
  const [erro, setErro] = useState('')
  const [feito, setFeito] = useState<{ turmas: number; alunos: number } | null>(null)
  const [enviando, setEnviando] = useState(false)
  const prontas = turmas.filter((t) => t.disciplinas.trim())

  async function ler(e: ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0]
    setErro(''); setFeito(null); setTurmas([])
    if (!arquivo) return
    try {
      const { readSheet } = await import('read-excel-file/browser')
      setTurmas(agrupar(await readSheet(arquivo)))
    } catch (x) {
      setErro(x instanceof Error && x.name === 'PlanilhaInvalida' ? x.message : 'Não consegui ler o arquivo. Salve como .xlsx e tente de novo.')
    }
  }
  async function importar() {
    setEnviando(true); setErro('')
    const r = await fetch('/api/turmas/importar', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ano, professor, turmas: prontas.map((t) => ({ nome: t.nome, curso: t.curso, alunos: t.alunos, disciplinas: t.disciplinas.split(';').map((d) => d.trim()).filter(Boolean) })) }),
    }).catch(() => null)
    const corpo = await r?.json().catch(() => null)
    setEnviando(false)
    if (!r?.ok) return setErro(corpo?.erro ?? 'Sem conexão. Tente de novo.')
    setFeito(corpo); setTurmas([]); router.refresh()
  }

  return (
    <section className="pilha">
      <label className="campo arquivo"><span>Planilha</span><input type="file" accept=".xlsx" onChange={ler} /></label>
      {turmas.length > 0 && <>
        <div className="rolar"><table>
          <thead><tr><th>Turma</th><th className="n">Alunos</th><th>Disciplinas que você quer criar</th></tr></thead>
          <tbody>{turmas.map((t, i) => <tr key={t.nome}><td><strong>{t.nome}</strong>{t.curso && <><br /><small>{t.curso}</small></>}</td><td className="n">{t.alunos.length}</td>
            <td><input aria-label={`Disciplinas da turma ${t.nome}`} value={t.disciplinas} placeholder="Ex.: Robótica; Algoritmos" onChange={(e) => setTurmas(turmas.map((x, j) => (j === i ? { ...x, disciplinas: e.target.value } : x)))} /></td></tr>)}</tbody>
        </table></div>
        <p><small>Turma sem disciplina fica de fora.</small></p>
        <div className="form linha">
          <label className="campo"><span>Professor</span><select value={professor} onChange={(e) => setProfessor(e.target.value)}>{professores.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
          <label className="campo"><span>Ano letivo</span><input type="number" value={ano} onChange={(e) => setAno(Number(e.target.value))} /></label>
          <button type="button" disabled={enviando || !prontas.length} onClick={importar}>{enviando ? 'Importando…' : `Importar ${prontas.reduce((n, t) => n + t.alunos.length, 0)} alunos`}</button>
        </div></>}
      <p role="status" className={erro ? 'erro' : 'ok'}>{erro || (feito && <>Pronto: {feito.turmas} turmas e {feito.alunos} alunos novos. <Link href="/painel">Ver turmas</Link></>)}</p>
    </section>
  )
}
