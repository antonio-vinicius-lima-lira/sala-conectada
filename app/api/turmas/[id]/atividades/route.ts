import { ENSINAM } from '../../../../../lib/config.ts'
import { criarAtividade, listarAtividades, novaAtividade } from '../../../../../lib/sala.ts'
import { rota } from '../../../../../lib/web.ts'

export const GET = rota([], ({ sessao, params }) => listarAtividades(sessao, params.id))
export const POST = rota(ENSINAM, async ({ sessao, params, corpo }) => criarAtividade(sessao, params.id, await corpo(novaAtividade)))
