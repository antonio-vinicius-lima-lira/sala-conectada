import { CADASTRO } from '../../../lib/config.ts'
import { criarTurma, listarTurmas, novaTurma } from '../../../lib/sala.ts'
import { rota } from '../../../lib/web.ts'

export const GET = rota([], ({ sessao }) => listarTurmas(sessao))
export const POST = rota([CADASTRO], async ({ sessao, corpo }) => criarTurma(sessao, await corpo(novaTurma)))
