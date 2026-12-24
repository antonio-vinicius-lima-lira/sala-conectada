'use client'
import { useState } from 'react'
import { CURSOS, materiasDoCurso } from '../lib/materias.ts'
import type { Sala } from '../lib/sala.ts'
import { Campo } from './Campo.tsx'

const NOVA = '+nova'
const SEM = '+sem'
const igual = (a: string, b: string) => a.toLocaleLowerCase('pt-BR') === b.toLocaleLowerCase('pt-BR')

/** Curso, depois turma, depois matéria: cada escolha limita a seguinte. Com `podeCriar`, aceita turma que ainda não existe. */
export function EscolherTurma({ salas, podeCriar = false }: { salas: Sala[]; podeCriar?: boolean }) {
  const [curso, setCurso] = useState('')
  const [turma, setTurma] = useState('')
  const [materia, setMateria] = useState('')
  const nomeCurso = curso === SEM ? '' : curso
  const cursos = [...new Set([...(podeCriar ? CURSOS : []), ...salas.map((s) => s.curso)])].filter(Boolean).sort((a, b) => a.localeCompare(b, 'pt-BR'))
  const doCurso = salas.filter((s) => s.curso === nomeCurso)
  const jaTem = doCurso.find((s) => s.nome === turma)?.disciplinas ?? []
  return (
    <>
      <Campo rotulo="Curso"><select required value={curso} onChange={(e) => { setCurso(e.target.value); setTurma(''); setMateria('') }}>
        <option value="" disabled>Escolha o curso</option>
        {cursos.map((c) => <option key={c}>{c}</option>)}
        {(podeCriar || salas.some((s) => !s.curso)) && <option value={SEM}>Sem curso técnico</option>}
      </select></Campo>
      <input type="hidden" name="curso" value={nomeCurso} />
      <Campo rotulo="Turma"><select name={turma === NOVA ? undefined : 'turma'} required disabled={!curso} value={turma} onChange={(e) => { setTurma(e.target.value); setMateria('') }}>
        <option value="" disabled>{curso ? 'Escolha a turma' : 'Escolha primeiro o curso'}</option>
        {doCurso.map((s) => <option key={s.nome} value={s.nome}>{s.nome}, {s.ano}</option>)}
        {podeCriar && <option value={NOVA}>Criar outra turma…</option>}
      </select></Campo>
      {turma === NOVA && <Campo rotulo="Nome da turma" name="turma" maxLength={60} placeholder="Ex.: 104 Informática" autoFocus />}
      <Campo rotulo="Matéria"><select name={materia === NOVA ? undefined : 'disciplina'} required disabled={!turma} value={materia} onChange={(e) => setMateria(e.target.value)}>
        <option value="" disabled>{turma ? 'Escolha a matéria' : 'Escolha primeiro a turma'}</option>
        {materiasDoCurso(nomeCurso).map((g) => <optgroup key={g.grupo} label={g.grupo}>{g.itens.map((m) => {
          const tem = jaTem.some((d) => igual(d, m))
          return <option key={m} value={m} disabled={tem}>{m}{tem && ' (já tem)'}</option>
        })}</optgroup>)}
        <option value={NOVA}>Outra matéria…</option>
      </select></Campo>
      {materia === NOVA && <Campo rotulo="Nome da matéria" name="disciplina" maxLength={80} autoFocus />}
    </>
  )
}
