import { CADASTRO } from '../../../../lib/config.ts'
import { edicaoAluno, editarAluno } from '../../../../lib/editar.ts'
import { fichaDoAluno } from '../../../../lib/sala.ts'
import { rota } from '../../../../lib/web.ts'

export const GET = rota([], ({ sessao, params }) => fichaDoAluno(sessao, params.id))
export const PATCH = rota([CADASTRO], async ({ sessao, params, corpo }) => editarAluno(sessao, params.id, await corpo(edicaoAluno)))
