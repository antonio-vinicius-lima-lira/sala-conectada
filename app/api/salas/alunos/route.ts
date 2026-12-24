import { CADASTRO } from '../../../../lib/config.ts'
import { estudanteNaTurma, incluirEstudante, tirarEstudante } from '../../../../lib/editar.ts'
import { rota } from '../../../../lib/web.ts'

export const POST = rota([CADASTRO], async ({ sessao, corpo }) => incluirEstudante(sessao, await corpo(estudanteNaTurma)))
export const DELETE = rota([CADASTRO], async ({ sessao, corpo }) => tirarEstudante(sessao, await corpo(estudanteNaTurma)))
