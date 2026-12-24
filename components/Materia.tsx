'use client'
import { useState } from 'react'
import { MATERIAS } from '../lib/materias.ts'
import { Campo } from './Campo.tsx'

const OUTRA = '+outra'

export function Materia() {
  const [valor, setValor] = useState('')
  const outra = valor === OUTRA
  return (
    <>
      <Campo rotulo="Matéria"><select name={outra ? undefined : 'disciplina'} required value={valor} onChange={(e) => setValor(e.target.value)}>
        <option value="" disabled>Escolha a matéria</option>
        {MATERIAS.map((g) => <optgroup key={g.grupo} label={g.grupo}>{g.itens.map((m) => <option key={m}>{m}</option>)}</optgroup>)}
        <option value={OUTRA}>Outra matéria…</option>
      </select></Campo>
      {outra && <Campo rotulo="Nome da matéria" name="disciplina" maxLength={80} autoFocus />}
    </>
  )
}
