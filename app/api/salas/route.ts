import { CADASTRO } from '../../../lib/config.ts'
import { apagarTurma, edicaoTurma, editarTurma, qualTurma } from '../../../lib/editar.ts'
import { rota } from '../../../lib/web.ts'

export const PATCH = rota([CADASTRO], async ({ sessao, corpo }) => editarTurma(sessao, await corpo(edicaoTurma)))
export const DELETE = rota([CADASTRO], async ({ sessao, corpo }) => apagarTurma(sessao, await corpo(qualTurma)))
