export interface TurmaLida { nome: string; curso: string; disciplinas: string; alunos: string[] }

const limpar = (v: unknown) => String(v ?? '').trim().replace(/\s+/g, ' ')
const titulo = (v: unknown) => limpar(v).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')

function invalida(mensagem: string) {
  const e = new Error(mensagem)
  e.name = 'PlanilhaInvalida'
  return e
}

/** Junta as linhas por turma. Só lê as colunas que usa; qualquer outra (CPF, endereço) é ignorada. */
export function agrupar(linhas: unknown[][]): TurmaLida[] {
  const inicio = linhas.findIndex((l) => l.some((c) => titulo(c) === 'nome') && l.some((c) => titulo(c) === 'turma'))
  if (inicio < 0) throw invalida('A planilha precisa ter as colunas Nome e Turma.')
  const coluna = (...nomes: string[]) => linhas[inicio].findIndex((c) => nomes.includes(titulo(c)))
  const [nome, turma, curso, disciplinas] = [coluna('nome'), coluna('turma'), coluna('curso'), coluna('disciplinas', 'disciplina')]
  const turmas = new Map<string, TurmaLida>()
  for (const l of linhas.slice(inicio + 1)) {
    const [n, t] = [limpar(l[nome]), limpar(l[turma])]
    if (!n || !t) continue
    const atual = turmas.get(t) ?? { nome: t, curso: limpar(l[curso]), disciplinas: limpar(l[disciplinas]), alunos: [] }
    atual.alunos.push(n)
    turmas.set(t, atual)
  }
  if (!turmas.size) throw invalida('Não encontrei nenhum aluno com turma na planilha.')
  return [...turmas.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }))
}
